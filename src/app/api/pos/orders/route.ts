import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { AREA_ACCESS, requireStaff } from "@/lib/auth";
import { ApiError, assertSameOrigin, handleApiError } from "@/lib/http";
import { normalizePhone, posOrderSchema } from "@/lib/validation";
import { getSettings } from "@/lib/settings";
import { priceOrder } from "@/lib/pricing";
import { createOrder } from "@/lib/orders";
import { recordCashPayment, recordPendingManualPayment, startPaystackPayment } from "@/lib/payments";
import { writeAuditLog } from "@/lib/audit";

/** Create a walk-in / phone order from the cashier screen and record its payment. */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const staff = await requireStaff(AREA_ACCESS.pos);
    const input = posOrderSchema.parse(await request.json());
    const settings = await getSettings();

    // Cashiers have a discount ceiling; managers and admins do not.
    if (
      staff.role === "CASHIER" &&
      input.discountPercent > settings.cashierMaxDiscountPercent
    ) {
      throw new ApiError(403, `Cashiers can give at most ${settings.cashierMaxDiscountPercent}% discount.`);
    }
    if (input.promoCode && input.discountPercent > 0) {
      throw new ApiError(400, "Use either a promo code or a manual discount, not both.");
    }

    if (input.tableId) {
      const table = await db.diningTable.findUnique({ where: { id: input.tableId } });
      if (!table?.isActive) throw new ApiError(400, "That table is not available.");
    }

    const priced = await priceOrder({
      items: input.items,
      type: input.type,
      settings,
      promoCode: input.promoCode,
      manualDiscountPercent: input.discountPercent,
    });

    // Check cash BEFORE creating anything, so a typo doesn't leave an orphan order behind.
    if (input.payment.method === "CASH" && input.payment.amountTenderedKobo < priced.totalKobo) {
      throw new ApiError(400, "The cash received is less than the total.");
    }

    const order = await createOrder({
      source: "POS",
      type: input.type,
      customerName: input.customerName || "Walk-in customer",
      customerPhone: input.customerPhone ? normalizePhone(input.customerPhone) : "",
      deliveryAddress: input.type === "DELIVERY" ? input.deliveryAddress : null,
      notes: input.notes,
      tableId: input.type === "DINE_IN" ? input.tableId : null,
      staffId: staff.id,
      priced,
    });

    let paystackUrl: string | null = null;
    let changeKobo = 0;
    let pendingPaymentId: string | null = null;

    switch (input.payment.method) {
      case "CASH":
        await recordCashPayment({
          orderId: order.id,
          totalKobo: priced.totalKobo,
          tenderedKobo: input.payment.amountTenderedKobo,
        });
        changeKobo = input.payment.amountTenderedKobo - priced.totalKobo;
        break;
      case "BANK_TRANSFER":
      case "CARD_TERMINAL":
        pendingPaymentId = (
          await recordPendingManualPayment({
            orderId: order.id,
            method: input.payment.method,
            totalKobo: priced.totalKobo,
            note: input.payment.externalNote,
          })
        ).id;
        break;
      case "PAYSTACK": {
        const started = await startPaystackPayment({
          orderId: order.id,
          email: input.payment.email,
          callbackPath: "/checkout/callback",
        });
        paystackUrl = started.authorizationUrl;
        break;
      }
    }

    if (priced.discountKobo > 0) {
      await writeAuditLog({
        staffId: staff.id,
        action: "DISCOUNT_APPLIED",
        entityType: "Order",
        entityId: order.id,
        details: { discountKobo: priced.discountKobo, percent: input.discountPercent, promo: input.promoCode ?? null },
      });
    }

    return NextResponse.json({
      orderId: order.id,
      orderNumber: order.orderNumber,
      totalKobo: priced.totalKobo,
      changeKobo,
      paystackUrl,
      pendingPaymentId,
      paymentMethod: input.payment.method,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

/** Recent orders + search (order number, customer name or phone). */
export async function GET(request: Request) {
  try {
    await requireStaff(AREA_ACCESS.pos);
    const q = (new URL(request.url).searchParams.get("q") ?? "").trim().slice(0, 50);
    const orders = await db.order.findMany({
      where: q
        ? {
            OR: [
              { orderNumber: { contains: q.toUpperCase() } },
              { customerName: { contains: q, mode: "insensitive" } },
              { customerPhone: { contains: normalizePhone(q) || q } },
            ],
          }
        : undefined,
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { payments: { orderBy: { createdAt: "desc" } } },
    });

    return NextResponse.json(
      orders.map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        type: o.type,
        status: o.status,
        paymentStatus: o.paymentStatus,
        customerName: o.customerName,
        totalKobo: o.totalKobo,
        createdAt: o.createdAt.toISOString(),
        payments: o.payments.map((p) => ({
          id: p.id,
          method: p.method,
          status: p.status,
          amountKobo: p.amountKobo,
          changeKobo: p.changeKobo,
        })),
      })),
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
