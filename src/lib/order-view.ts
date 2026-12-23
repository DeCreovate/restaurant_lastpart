import { db } from "@/lib/db";

/**
 * The ONLY customer-safe shape of an order. It deliberately leaves out the
 * phone number, email, address, staff and payment internals.
 */
export async function getCustomerOrderView(where: { orderNumber: string; trackingCode?: string; phone?: string }) {
  const order = await db.order.findUnique({
    where: { orderNumber: where.orderNumber },
    include: { items: true },
  });
  if (!order) return null;
  if (where.trackingCode && order.trackingCode !== where.trackingCode) return null;
  if (where.phone && order.customerPhone !== where.phone) return null;
  if (!where.trackingCode && !where.phone) return null;

  return {
    orderNumber: order.orderNumber,
    trackingCode: where.trackingCode ? order.trackingCode : undefined,
    type: order.type,
    status: order.status,
    paymentStatus: order.paymentStatus,
    cancelReason: order.status === "CANCELLED" ? order.cancelReason : null,
    createdAt: order.createdAt.toISOString(),
    subtotalKobo: order.subtotalKobo,
    discountKobo: order.discountKobo,
    deliveryFeeKobo: order.deliveryFeeKobo,
    taxKobo: order.taxKobo,
    totalKobo: order.totalKobo,
    items: order.items.map((i) => ({
      name: i.nameSnapshot,
      variationName: i.variationName,
      quantity: i.quantity,
      lineTotalKobo: i.lineTotalKobo,
    })),
  };
}
