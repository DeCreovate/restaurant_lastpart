import "server-only";
import { randomBytes } from "crypto";
import { db } from "@/lib/db";
import { ApiError } from "@/lib/http";
import { writeAuditLog } from "@/lib/audit";
import { initializePaystackTransaction, verifyPaystackTransaction } from "@/lib/paystack";
import type { Prisma } from "@/generated/prisma/client";

/**
 * Rule of this file: an order becomes PAID only when
 *   (a) Paystack's server confirms it AND the amount/currency match, or
 *   (b) cash was handed over (amount recorded), or
 *   (c) a staff member confirms a transfer/terminal payment with a reference.
 * Nothing the browser says ("payment successful!") is ever trusted.
 */

function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

// ---------------------------------------------------------------------------
// Paystack
// ---------------------------------------------------------------------------

/** Starts (or restarts) an online payment for an existing order. Returns the Paystack checkout URL. */
export async function startPaystackPayment(params: { orderId: string; email: string; callbackPath?: string }) {
  const order = await db.order.findUnique({ where: { id: params.orderId } });
  if (!order) throw new ApiError(404, "Order not found.");
  if (order.paymentStatus === "PAID") throw new ApiError(409, "This order is already paid.");
  if (order.status === "CANCELLED") throw new ApiError(409, "This order was cancelled.");

  const reference = `${order.orderNumber}-${randomBytes(4).toString("hex")}`;

  // Save the payment first so the webhook can always find it, even if it arrives before the redirect.
  const payment = await db.payment.create({
    data: {
      orderId: order.id,
      method: "PAYSTACK",
      status: "PENDING",
      amountKobo: order.totalKobo,
      reference,
    },
  });
  await db.order.update({ where: { id: order.id }, data: { paymentStatus: "PENDING" } });

  try {
    const init = await initializePaystackTransaction({
      email: params.email,
      amountKobo: order.totalKobo,
      reference,
      callbackUrl: `${siteUrl()}${params.callbackPath ?? "/checkout/callback"}`,
      metadata: { orderNumber: order.orderNumber },
    });
    return { authorizationUrl: init.authorization_url, reference, paymentId: payment.id };
  } catch (error) {
    await db.payment.delete({ where: { id: payment.id } }).catch(() => undefined);
    throw error;
  }
}

export type SettleResult = {
  outcome: "paid" | "failed" | "pending" | "unknown";
  orderNumber?: string;
  trackingCode?: string;
};

/**
 * Asks Paystack (server to server) what really happened to this reference,
 * then updates our records. Safe to call many times, from the redirect page,
 * the webhook, or both at once: only ONE caller can flip PENDING -> PAID.
 */
export async function settlePaystackReference(reference: string): Promise<SettleResult> {
  const payment = await db.payment.findUnique({ where: { reference }, include: { order: true } });
  if (!payment || payment.method !== "PAYSTACK") return { outcome: "unknown" };

  const base = { orderNumber: payment.order.orderNumber, trackingCode: payment.order.trackingCode };
  if (payment.status === "PAID") return { outcome: "paid", ...base };

  const gateway = await verifyPaystackTransaction(reference);

  if (gateway.status === "success") {
    if (gateway.amount !== payment.amountKobo || gateway.currency !== "NGN") {
      // Money moved but not the amount we expected. Do NOT mark paid: a human must review.
      await db.payment.update({
        where: { id: payment.id },
        data: { status: "FAILED", rawGatewayResponse: gateway as unknown as Prisma.InputJsonValue },
      });
      await writeAuditLog({
        staffId: null,
        action: "PAYMENT_AMOUNT_MISMATCH",
        entityType: "Payment",
        entityId: payment.id,
        details: { expected: payment.amountKobo, received: gateway.amount, currency: gateway.currency },
      });
      return { outcome: "failed", ...base };
    }

    await db.$transaction(async (tx) => {
      // Only the first caller changes a row; later callers see count 0 and do nothing.
      const claimed = await tx.payment.updateMany({
        where: { id: payment.id, status: { not: "PAID" } },
        data: {
          status: "PAID",
          paidAt: gateway.paid_at ? new Date(gateway.paid_at) : new Date(),
          rawGatewayResponse: gateway as unknown as Prisma.InputJsonValue,
        },
      });
      if (claimed.count === 1) {
        await tx.order.update({ where: { id: payment.orderId }, data: { paymentStatus: "PAID" } });
      }
    });
    return { outcome: "paid", ...base };
  }

  if (["failed", "abandoned", "reversed"].includes(gateway.status)) {
    await db.payment.updateMany({
      where: { id: payment.id, status: "PENDING" },
      data: { status: "FAILED", rawGatewayResponse: gateway as unknown as Prisma.InputJsonValue },
    });
    // Only flag the order if it has no other successful/pending attempt.
    await db.order.updateMany({
      where: { id: payment.orderId, paymentStatus: "PENDING", payments: { none: { status: { in: ["PAID", "PENDING"] } } } },
      data: { paymentStatus: "FAILED" },
    });
    return { outcome: "failed", ...base };
  }

  return { outcome: "pending", ...base };
}

// ---------------------------------------------------------------------------
// POS payments (cash / transfer / terminal)
// ---------------------------------------------------------------------------

export async function recordCashPayment(params: { orderId: string; totalKobo: number; tenderedKobo: number }) {
  if (params.tenderedKobo < params.totalKobo) {
    throw new ApiError(400, "The cash received is less than the total.");
  }
  await db.$transaction([
    db.payment.create({
      data: {
        orderId: params.orderId,
        method: "CASH",
        status: "PAID",
        amountKobo: params.totalKobo,
        amountTenderedKobo: params.tenderedKobo,
        changeKobo: params.tenderedKobo - params.totalKobo,
        paidAt: new Date(),
      },
    }),
    db.order.update({ where: { id: params.orderId }, data: { paymentStatus: "PAID" } }),
  ]);
}

/** Transfer / card terminal start as PENDING and must be confirmed by staff (see confirmManualPayment). */
export async function recordPendingManualPayment(params: {
  orderId: string;
  method: "BANK_TRANSFER" | "CARD_TERMINAL";
  totalKobo: number;
  note?: string | null;
}) {
  return db.payment.create({
    data: {
      orderId: params.orderId,
      method: params.method,
      status: "PENDING",
      amountKobo: params.totalKobo,
      externalNote: params.note ?? null,
    },
  });
}

/** Staff verifies the money really arrived (checked bank app / terminal slip) and records the proof. */
export async function confirmManualPayment(params: { paymentId: string; staffId: string; reference: string }) {
  const payment = await db.payment.findUnique({ where: { id: params.paymentId } });
  if (!payment) throw new ApiError(404, "Payment not found.");
  if (payment.method !== "BANK_TRANSFER" && payment.method !== "CARD_TERMINAL") {
    throw new ApiError(400, "Only transfer and terminal payments are confirmed manually.");
  }

  await db.$transaction(async (tx) => {
    const claimed = await tx.payment.updateMany({
      where: { id: payment.id, status: "PENDING" },
      data: {
        status: "PAID",
        paidAt: new Date(),
        confirmedById: params.staffId,
        externalNote: [payment.externalNote, `Ref: ${params.reference}`].filter(Boolean).join(" | "),
      },
    });
    if (claimed.count === 0) throw new ApiError(409, "This payment was already handled.");
    await tx.order.update({ where: { id: payment.orderId }, data: { paymentStatus: "PAID" } });
  });

  await writeAuditLog({
    staffId: params.staffId,
    action: "PAYMENT_CONFIRMED",
    entityType: "Payment",
    entityId: payment.id,
    details: { method: payment.method, reference: params.reference },
  });
}
