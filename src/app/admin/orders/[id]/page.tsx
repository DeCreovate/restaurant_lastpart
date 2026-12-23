import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Printer } from "lucide-react";
import { db } from "@/lib/db";
import { formatNaira } from "@/lib/money";
import { ORDER_TYPE_LABELS, PAYMENT_METHOD_LABELS, STATUS_TRANSITIONS } from "@/lib/constants";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/ui/StatusBadge";
import { OrderActions } from "@/components/admin/OrderActions";

export default async function AdminOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const order = await db.order.findUnique({
    where: { id },
    include: {
      items: true,
      table: true,
      staff: { select: { fullName: true } },
      payments: { orderBy: { createdAt: "desc" }, include: { confirmedBy: { select: { fullName: true } } } },
    },
  });
  if (!order) notFound();

  const nextStatuses = (STATUS_TRANSITIONS[order.status] ?? []).filter(
    (s) => s !== "CANCELLED" && (s !== "OUT_FOR_DELIVERY" || order.type === "DELIVERY") && !(s === "COMPLETED" && order.type === "DELIVERY" && order.status === "READY")
  );
  const pendingManualPayment = order.payments.find((p) => p.status === "PENDING" && (p.method === "BANK_TRANSFER" || p.method === "CARD_TERMINAL"));

  return (
    <div className="space-y-6">
      <Link href="/admin/orders" className="inline-flex items-center gap-1 text-sm text-ink-soft hover:text-ink"><ArrowLeft className="h-4 w-4" aria-hidden /> All orders</Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-mono text-3xl font-bold tracking-wider">{order.orderNumber}</h1>
          <p className="mt-1 text-sm text-ink-soft">
            {ORDER_TYPE_LABELS[order.type]}{order.table ? ` · Table ${order.table.label}` : ""} · {order.source === "WEBSITE" ? "Website" : `POS${order.staff ? ` (${order.staff.fullName})` : ""}`} · {order.createdAt.toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}
          </p>
          <div className="mt-2 flex gap-2"><OrderStatusBadge status={order.status} /><PaymentStatusBadge status={order.paymentStatus} /></div>
        </div>
        <div className="flex flex-wrap gap-2">
          {order.paymentStatus === "PAID" && <a href={`/print/receipt/${order.orderNumber}`} target="_blank" rel="noopener" className="btn-secondary"><Printer className="h-4 w-4" aria-hidden /> Reprint receipt</a>}
          <a href={`/print/ticket/${order.orderNumber}`} target="_blank" rel="noopener" className="btn-secondary"><Printer className="h-4 w-4" aria-hidden /> Reprint ticket</a>
        </div>
      </div>

      {order.status === "CANCELLED" && order.cancelReason && (
        <p className="rounded-lg bg-danger/10 p-4 text-sm text-danger"><b>Cancelled:</b> {order.cancelReason}</p>
      )}

      <OrderActions
        orderId={order.id}
        nextStatuses={nextStatuses}
        canCancel={order.status !== "CANCELLED" && order.status !== "COMPLETED"}
        pendingPaymentId={pendingManualPayment?.id ?? null}
        isPaid={order.paymentStatus === "PAID"}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card p-5 lg:col-span-2">
          <h2 className="font-display text-xl font-semibold">Items</h2>
          <ul className="mt-4 divide-y divide-line">
            {order.items.map((item) => (
              <li key={item.id} className="flex justify-between gap-4 py-3 text-sm">
                <div>
                  <p className="font-semibold">{item.quantity} × {item.nameSnapshot}{item.variationName ? ` (${item.variationName})` : ""}</p>
                  <p className="text-ink-soft">{formatNaira(item.unitPriceKobo)} each</p>
                  {(item.extras as { name: string; priceKobo: number }[]).map((e, i) => <p key={i} className="text-ink-soft">+ {e.name} ({formatNaira(e.priceKobo)})</p>)}
                  {item.instructions && <p className="italic">“{item.instructions}”</p>}
                </div>
                <p className="font-semibold">{formatNaira(item.lineTotalKobo)}</p>
              </li>
            ))}
          </ul>
          <dl className="mt-4 space-y-1 border-t border-line pt-4 text-sm">
            <div className="flex justify-between"><dt className="text-ink-soft">Subtotal</dt><dd>{formatNaira(order.subtotalKobo)}</dd></div>
            {order.discountKobo > 0 && <div className="flex justify-between"><dt className="text-ink-soft">Discount</dt><dd>-{formatNaira(order.discountKobo)}</dd></div>}
            {order.deliveryFeeKobo > 0 && <div className="flex justify-between"><dt className="text-ink-soft">Delivery</dt><dd>{formatNaira(order.deliveryFeeKobo)}</dd></div>}
            {order.taxKobo > 0 && <div className="flex justify-between"><dt className="text-ink-soft">Tax</dt><dd>{formatNaira(order.taxKobo)}</dd></div>}
            <div className="flex justify-between text-lg font-bold"><dt>Total</dt><dd>{formatNaira(order.totalKobo)}</dd></div>
          </dl>
        </section>

        <div className="space-y-6">
          <section className="card p-5 text-sm">
            <h2 className="font-display text-xl font-semibold">Customer</h2>
            <dl className="mt-3 space-y-2">
              <div><dt className="text-ink-soft">Name</dt><dd>{order.customerName}</dd></div>
              {order.customerPhone && <div><dt className="text-ink-soft">Phone</dt><dd>{order.customerPhone}</dd></div>}
              {order.customerEmail && <div><dt className="text-ink-soft">Email</dt><dd>{order.customerEmail}</dd></div>}
              {order.deliveryAddress && <div><dt className="text-ink-soft">Address</dt><dd>{order.deliveryAddress}</dd></div>}
              {order.deliveryInstructions && <div><dt className="text-ink-soft">Delivery instructions</dt><dd>{order.deliveryInstructions}</dd></div>}
              {order.notes && <div><dt className="text-ink-soft">Order notes</dt><dd>{order.notes}</dd></div>}
            </dl>
          </section>
          <section className="card p-5 text-sm">
            <h2 className="font-display text-xl font-semibold">Payments</h2>
            {order.payments.length === 0 ? <p className="mt-3 text-ink-soft">No payment attempts yet.</p> : (
              <ul className="mt-3 space-y-3">
                {order.payments.map((p) => (
                  <li key={p.id} className="rounded-lg border border-line p-3">
                    <div className="flex items-center justify-between"><span className="font-semibold">{PAYMENT_METHOD_LABELS[p.method]}</span><PaymentStatusBadge status={p.status} /></div>
                    <p className="mt-1">{formatNaira(p.amountKobo)}</p>
                    {p.reference && <p className="break-all font-mono text-xs text-ink-soft">{p.reference}</p>}
                    {p.amountTenderedKobo != null && <p className="text-ink-soft">Received {formatNaira(p.amountTenderedKobo)} · change {formatNaira(p.changeKobo ?? 0)}</p>}
                    {p.externalNote && <p className="text-ink-soft">{p.externalNote}</p>}
                    {p.confirmedBy && <p className="text-ink-soft">Confirmed by {p.confirmedBy.fullName}</p>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
