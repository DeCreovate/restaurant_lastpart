import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from "@/lib/constants";

const ORDER_COLORS: Record<string, string> = {
  NEW: "bg-accent/20 text-amber-900",
  ACCEPTED: "bg-sky-100 text-sky-900",
  PREPARING: "bg-orange-100 text-orange-900",
  READY: "bg-herb/15 text-herb",
  OUT_FOR_DELIVERY: "bg-indigo-100 text-indigo-900",
  COMPLETED: "bg-stone-200 text-stone-800",
  CANCELLED: "bg-danger/10 text-danger",
};

const PAYMENT_COLORS: Record<string, string> = {
  PENDING: "bg-accent/20 text-amber-900",
  PAID: "bg-herb/15 text-herb",
  FAILED: "bg-danger/10 text-danger",
  REFUNDED: "bg-stone-200 text-stone-800",
};

export function OrderStatusBadge({ status }: { status: keyof typeof ORDER_STATUS_LABELS }) {
  return <span className={`badge ${ORDER_COLORS[status]}`}>{ORDER_STATUS_LABELS[status]}</span>;
}

export function PaymentStatusBadge({ status }: { status: keyof typeof PAYMENT_STATUS_LABELS }) {
  return <span className={`badge ${PAYMENT_COLORS[status]}`}>{PAYMENT_STATUS_LABELS[status]}</span>;
}
