import { db } from "@/lib/db";
import { getCurrentStaff } from "@/lib/auth";
import { getSettings } from "@/lib/settings";

/**
 * Loads an order for a print page.
 * Allowed: any signed-in staff member, OR a customer holding the order's private tracking code
 * (receipts only: kitchen tickets are never shown to customers).
 */
export async function loadPrintableOrder(params: { orderNumber: string; code?: string; kind: "receipt" | "ticket" }) {
  const order = await db.order.findUnique({
    where: { orderNumber: params.orderNumber.toUpperCase() },
    include: {
      items: true,
      table: { select: { label: true } },
      payments: { orderBy: { createdAt: "desc" }, take: 1 },
    },
  });
  if (!order) return null;

  const staff = await getCurrentStaff();
  const customerAllowed = params.kind === "receipt" && !!params.code && params.code === order.trackingCode;
  if (!staff && !customerAllowed) return null;

  const settings = await getSettings();
  return { order, settings, isStaff: !!staff };
}
