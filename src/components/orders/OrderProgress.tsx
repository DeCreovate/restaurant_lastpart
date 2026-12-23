import { Check } from "lucide-react";
import { formatNaira } from "@/lib/money";
import {
  ORDER_STATUS_LABELS,
  ORDER_TYPE_LABELS,
  TRACKING_STEPS_DELIVERY,
  TRACKING_STEPS_PICKUP,
} from "@/lib/constants";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/ui/StatusBadge";

export type CustomerOrder = {
  orderNumber: string;
  trackingCode?: string;
  type: keyof typeof ORDER_TYPE_LABELS;
  status: keyof typeof ORDER_STATUS_LABELS;
  paymentStatus: "PENDING" | "PAID" | "FAILED" | "REFUNDED";
  cancelReason: string | null;
  createdAt: string;
  subtotalKobo: number;
  discountKobo: number;
  deliveryFeeKobo: number;
  taxKobo: number;
  totalKobo: number;
  items: { name: string; variationName: string | null; quantity: number; lineTotalKobo: number }[];
};

/** Step-by-step progress bar plus an itemised summary. */
export function OrderProgress({ order }: { order: CustomerOrder }) {
  const steps: readonly (keyof typeof ORDER_STATUS_LABELS)[] =
    order.type === "DELIVERY" ? TRACKING_STEPS_DELIVERY : TRACKING_STEPS_PICKUP;
  const currentIndex = steps.indexOf(order.status);

  return (
    <div className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-ink-soft">Order number</p>
          <p className="font-mono text-2xl font-bold tracking-wider">{order.orderNumber}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <OrderStatusBadge status={order.status} />
          <PaymentStatusBadge status={order.paymentStatus} />
        </div>
      </div>

      {order.status === "CANCELLED" ? (
        <p role="status" className="mt-6 rounded-lg bg-danger/10 p-4 text-sm text-danger">
          This order was cancelled{order.cancelReason ? `: ${order.cancelReason}` : "."}
        </p>
      ) : (
        <ol className="mt-8 space-y-0" aria-label="Order progress">
          {steps.map((step, index) => {
            const done = index < currentIndex || order.status === "COMPLETED";
            const current = index === currentIndex && order.status !== "COMPLETED";
            return (
              <li key={step} className="relative flex gap-4 pb-6 last:pb-0" aria-current={current ? "step" : undefined}>
                {index < steps.length - 1 && (
                  <span className={`absolute left-[15px] top-8 h-[calc(100%-2rem)] w-0.5 ${done ? "bg-herb" : "bg-line"}`} aria-hidden />
                )}
                <span
                  className={`z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold ${
                    done ? "border-herb bg-herb text-white" : current ? "border-brand bg-brand text-white" : "border-line bg-white text-ink-soft"
                  }`}
                >
                  {done ? <Check className="h-4 w-4" aria-hidden /> : index + 1}
                </span>
                <div className="pt-1">
                  <p className={`text-sm font-semibold ${current ? "text-brand" : done ? "text-ink" : "text-ink-soft"}`}>{ORDER_STATUS_LABELS[step]}</p>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <div className="mt-8 border-t border-line pt-5">
        <p className="text-sm font-semibold">{ORDER_TYPE_LABELS[order.type]}</p>
        <ul className="mt-3 space-y-1.5 text-sm">
          {order.items.map((item, i) => (
            <li key={i} className="flex justify-between gap-3">
              <span>{item.quantity} × {item.name}{item.variationName ? ` (${item.variationName})` : ""}</span>
              <span>{formatNaira(item.lineTotalKobo)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-4 space-y-1 border-t border-line pt-3 text-sm">
          {order.discountKobo > 0 && <div className="flex justify-between text-herb"><dt>Discount</dt><dd>-{formatNaira(order.discountKobo)}</dd></div>}
          {order.deliveryFeeKobo > 0 && <div className="flex justify-between"><dt>Delivery</dt><dd>{formatNaira(order.deliveryFeeKobo)}</dd></div>}
          {order.taxKobo > 0 && <div className="flex justify-between"><dt>Tax</dt><dd>{formatNaira(order.taxKobo)}</dd></div>}
          <div className="flex justify-between font-semibold"><dt>Total</dt><dd>{formatNaira(order.totalKobo)}</dd></div>
        </dl>
      </div>
    </div>
  );
}
