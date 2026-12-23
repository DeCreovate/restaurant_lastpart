import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { ORDER_TYPE_LABELS, PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS } from "@/lib/constants";
import { formatNaira } from "@/lib/money";

/**
 * Plain-text receipt/ticket used ONLY by the optional local print bridge.
 * (The normal browser printing uses the /print pages.) Thermal printers
 * print monospaced text, so we pad everything to a fixed column width.
 */

const center = (text: string, width: number) => {
  const pad = Math.max(0, Math.floor((width - text.length) / 2));
  return " ".repeat(pad) + text;
};
const twoCol = (left: string, right: string, width: number) => {
  const space = Math.max(1, width - left.length - right.length);
  return left + " ".repeat(space) + right;
};
const rule = (width: number) => "-".repeat(width);
// Naira sign is not in most printer code pages.
const money = (kobo: number) => formatNaira(kobo).replace("₦", "N");

export async function buildPrintText(orderId: string, type: "RECEIPT" | "KITCHEN_TICKET", width: number) {
  const order = await db.order.findUnique({
    where: { id: orderId },
    include: { items: true, table: true, payments: { orderBy: { createdAt: "desc" }, take: 1 } },
  });
  if (!order) return null;
  const settings = await getSettings();
  const when = order.createdAt.toLocaleString("en-NG", { dateStyle: "short", timeStyle: "short" });
  const lines: string[] = [];

  if (type === "KITCHEN_TICKET") {
    lines.push(center("KITCHEN TICKET", width), "");
    lines.push(center(`#${order.orderNumber}`, width), "");
    lines.push(
      ORDER_TYPE_LABELS[order.type].toUpperCase() + (order.table ? `  Table ${order.table.label}` : ""),
      `Received: ${when}`,
      rule(width)
    );
    for (const item of order.items) {
      lines.push(`${item.quantity} x ${item.nameSnapshot}${item.variationName ? ` (${item.variationName})` : ""}`);
      for (const extra of item.extras as { name: string }[]) lines.push(`   + ${extra.name}`);
      if (item.instructions) lines.push(`   NOTE: ${item.instructions}`);
    }
    if (order.notes) lines.push(rule(width), `ORDER NOTE: ${order.notes}`);
    if (order.deliveryInstructions) lines.push(`DELIVERY: ${order.deliveryInstructions}`);
    return lines.join("\n");
  }

  lines.push(center(settings.name, width), center(settings.address, width), center(settings.phone, width), rule(width));
  lines.push(`Order: ${order.orderNumber}`, `Date: ${when}`, `Type: ${ORDER_TYPE_LABELS[order.type]}`);
  if (order.customerName) lines.push(`Customer: ${order.customerName}`);
  lines.push(rule(width));
  for (const item of order.items) {
    lines.push(
      twoCol(
        `${item.quantity} x ${item.nameSnapshot}${item.variationName ? ` (${item.variationName})` : ""}`,
        money(item.lineTotalKobo),
        width
      )
    );
    for (const extra of item.extras as { name: string; priceKobo: number }[]) {
      lines.push(`   + ${extra.name}`);
    }
  }
  lines.push(rule(width), twoCol("Subtotal", money(order.subtotalKobo), width));
  if (order.discountKobo) lines.push(twoCol("Discount", `-${money(order.discountKobo)}`, width));
  if (order.deliveryFeeKobo) lines.push(twoCol("Delivery", money(order.deliveryFeeKobo), width));
  if (order.taxKobo) lines.push(twoCol("Tax", money(order.taxKobo), width));
  lines.push(twoCol("TOTAL", money(order.totalKobo), width), rule(width));
  const payment = order.payments[0];
  if (payment) lines.push(`Paid by: ${PAYMENT_METHOD_LABELS[payment.method]}`);
  lines.push(`Payment: ${PAYMENT_STATUS_LABELS[order.paymentStatus]}`, "", center(settings.receiptFooter, width));
  return lines.join("\n");
}
