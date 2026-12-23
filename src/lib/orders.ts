import { randomBytes } from "crypto";
import { db } from "@/lib/db";
import { ApiError } from "@/lib/http";
import { STATUS_TRANSITIONS } from "@/lib/constants";
import { writeAuditLog } from "@/lib/audit";
import type { OrderSource, OrderStatus, OrderType, Prisma } from "@/generated/prisma/client";
import type { PricedOrder } from "@/lib/pricing";

// No 0/O/1/I so staff never misread an order number.
const ORDER_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function randomCode(length: number): string {
  const bytes = randomBytes(length);
  return Array.from(bytes, (b) => ORDER_CODE_ALPHABET[b % ORDER_CODE_ALPHABET.length]).join("");
}

/** e.g. "1215-K7QD" (month+day, then 4 random characters). */
function makeOrderNumber(): string {
  const now = new Date();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  return `${mm}${dd}-${randomCode(4)}`;
}

export type NewOrderInput = {
  source: OrderSource;
  type: OrderType;
  customerName: string;
  customerPhone: string;
  customerEmail?: string | null;
  deliveryAddress?: string | null;
  deliveryInstructions?: string | null;
  notes?: string | null;
  tableId?: string | null;
  staffId?: string | null;
  priced: PricedOrder;
};

/**
 * Creates the order and its items in ONE database transaction.
 * The order number is random; the unique constraint guarantees no duplicates,
 * and we simply retry in the (very unlikely) event of a collision.
 */
export async function createOrder(input: NewOrderInput) {
  const { priced } = input;

  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await db.$transaction(async (tx) => {
        // Link repeat customers by phone (website orders always have one).
        let customerId: string | null = null;
        if (input.customerPhone.length >= 7) {
          const existing = await tx.customer.findFirst({
            where: { phone: input.customerPhone },
            select: { id: true },
          });
          customerId =
            existing?.id ??
            (
              await tx.customer.create({
                data: {
                  fullName: input.customerName,
                  phone: input.customerPhone,
                  email: input.customerEmail ?? null,
                },
              })
            ).id;
        }

        return tx.order.create({
          data: {
            orderNumber: makeOrderNumber(),
            trackingCode: randomCode(12),
            source: input.source,
            type: input.type,
            customerId,
            customerName: input.customerName,
            customerPhone: input.customerPhone,
            customerEmail: input.customerEmail ?? null,
            deliveryAddress: input.deliveryAddress ?? null,
            deliveryInstructions: input.deliveryInstructions ?? null,
            notes: input.notes ?? null,
            tableId: input.tableId ?? null,
            staffId: input.staffId ?? null,
            promotionId: priced.promotionId,
            subtotalKobo: priced.subtotalKobo,
            discountKobo: priced.discountKobo,
            deliveryFeeKobo: priced.deliveryFeeKobo,
            taxKobo: priced.taxKobo,
            totalKobo: priced.totalKobo,
            items: {
              create: priced.lines.map((line) => ({
                menuItemId: line.menuItemId,
                nameSnapshot: line.nameSnapshot,
                descriptionSnapshot: line.descriptionSnapshot,
                variationName: line.variationName,
                unitPriceKobo: line.unitPriceKobo,
                quantity: line.quantity,
                extras: line.extras as Prisma.InputJsonValue,
                extrasTotalKobo: line.extrasTotalKobo,
                lineTotalKobo: line.lineTotalKobo,
                instructions: line.instructions,
              })),
            },
          },
        });
      });
    } catch (error) {
      const isCollision = (error as { code?: string }).code === "P2002";
      if (!isCollision || attempt === 4) throw error;
    }
  }
  throw new ApiError(500, "Could not generate an order number.");
}

/**
 * Moves an order to a new status.
 * - Only transitions listed in STATUS_TRANSITIONS are allowed.
 * - The UPDATE includes `status: current`, so if two screens click at the same
 *   moment only the first succeeds (no duplicate processing).
 * - Nothing past NEW (except cancelling) can happen before the order is paid.
 */
export async function changeOrderStatus(params: {
  orderId: string;
  to: OrderStatus;
  staffId: string;
  cancelReason?: string;
}) {
  const order = await db.order.findUnique({ where: { id: params.orderId } });
  if (!order) throw new ApiError(404, "Order not found.");

  if (!STATUS_TRANSITIONS[order.status]?.includes(params.to)) {
    throw new ApiError(409, `Cannot change an order from ${order.status} to ${params.to}.`);
  }
  if (params.to !== "CANCELLED" && order.paymentStatus !== "PAID") {
    throw new ApiError(409, "This order has not been paid yet.");
  }
  if (params.to === "OUT_FOR_DELIVERY" && order.type !== "DELIVERY") {
    throw new ApiError(409, "Only delivery orders can be sent out for delivery.");
  }
  if (params.to === "COMPLETED" && order.type === "DELIVERY" && order.status === "READY") {
    throw new ApiError(409, "Mark delivery orders as out for delivery first.");
  }
  if (params.to === "CANCELLED" && !params.cancelReason) {
    throw new ApiError(400, "A reason is required to cancel an order.");
  }

  const now = new Date();
  const result = await db.order.updateMany({
    where: { id: order.id, status: order.status },
    data: {
      status: params.to,
      cancelReason: params.to === "CANCELLED" ? params.cancelReason : undefined,
      acceptedAt: params.to === "ACCEPTED" ? now : undefined,
      readyAt: params.to === "READY" ? now : undefined,
      completedAt: params.to === "COMPLETED" ? now : undefined,
    },
  });
  if (result.count === 0) {
    throw new ApiError(409, "Someone else just updated this order. Refresh to see the latest status.");
  }

  await writeAuditLog({
    staffId: params.staffId,
    action: `ORDER_STATUS_${params.to}`,
    entityType: "Order",
    entityId: order.id,
    details: { from: order.status, to: params.to, reason: params.cancelReason ?? null },
  });
}
