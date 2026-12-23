"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Printer, Search, X } from "lucide-react";
import { formatNaira } from "@/lib/money";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/ui/StatusBadge";
import { ORDER_TYPE_LABELS, PAYMENT_METHOD_LABELS, ORDER_STATUS_LABELS } from "@/lib/constants";

type HistoryOrder = {
  id: string;
  orderNumber: string;
  type: keyof typeof ORDER_TYPE_LABELS;
  status: keyof typeof ORDER_STATUS_LABELS;
  paymentStatus: "PENDING" | "PAID" | "FAILED" | "REFUNDED";
  customerName: string;
  totalKobo: number;
  createdAt: string;
  payments: { id: string; method: keyof typeof PAYMENT_METHOD_LABELS; status: string; amountKobo: number; changeKobo: number | null }[];
};

/** Search previous orders, view transactions, reprint, and confirm pending transfer/terminal payments. */
export function PosHistory({ onClose, canCancel }: { onClose: () => void; canCancel: boolean }) {
  const [query, setQuery] = useState("");
  const [orders, setOrders] = useState<HistoryOrder[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [reference, setReference] = useState("");

  const load = useCallback(async (q: string) => {
    try {
      const response = await fetch(`/api/pos/orders?q=${encodeURIComponent(q)}`, { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      setOrders(body);
      setError(null);
    } catch (e) {
      setError((e as Error).message || "Could not load orders.");
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => load(query), 300);
    return () => clearTimeout(timer);
  }, [query, load]);

  async function confirmPayment(paymentId: string) {
    const response = await fetch(`/api/pos/payments/${paymentId}/confirm`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reference }),
    });
    const body = await response.json();
    if (!response.ok) {
      setError(body.error ?? "Could not confirm.");
      return;
    }
    setConfirming(null);
    setReference("");
    load(query);
  }

  async function cancelOrder(orderId: string) {
    const reason = window.prompt("Reason for cancelling this order?");
    if (!reason || reason.trim().length < 3) return;
    const response = await fetch(`/api/orders/${orderId}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "CANCELLED", cancelReason: reason }),
    });
    const body = await response.json();
    if (!response.ok) setError(body.error ?? "Could not cancel.");
    load(query);
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-ink/50" onClick={onClose}>
      <aside role="dialog" aria-modal="true" aria-label="Order history" className="flex h-full w-full max-w-xl flex-col bg-white" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-line p-4">
          <h2 className="font-display text-xl font-semibold">Orders and transactions</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="flex h-10 w-10 items-center justify-center rounded-md hover:bg-sand"><X className="h-5 w-5" /></button>
        </div>
        <div className="relative border-b border-line p-3">
          <Search className="pointer-events-none absolute left-6 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" aria-hidden />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Order number, name or phone" aria-label="Search orders" className="input pl-9" />
        </div>
        {error && <p role="alert" className="m-3 rounded-lg bg-danger/10 p-3 text-sm text-danger">{error}</p>}

        <ul className="flex-1 divide-y divide-line overflow-y-auto">
          {orders === null && <li className="flex justify-center p-10"><Loader2 className="h-6 w-6 animate-spin" aria-label="Loading" /></li>}
          {orders?.length === 0 && <li className="p-10 text-center text-sm text-ink-soft">No orders found.</li>}
          {orders?.map((o) => {
            const pending = o.payments.find((p) => p.status === "PENDING" && (p.method === "BANK_TRANSFER" || p.method === "CARD_TERMINAL"));
            return (
              <li key={o.id} className="space-y-2 p-4 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-base font-bold">{o.orderNumber}</p>
                    <p className="text-ink-soft">{ORDER_TYPE_LABELS[o.type]} · {o.customerName} · {new Date(o.createdAt).toLocaleString("en-NG", { dateStyle: "short", timeStyle: "short" })}</p>
                  </div>
                  <p className="font-semibold">{formatNaira(o.totalKobo)}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <OrderStatusBadge status={o.status} />
                  <PaymentStatusBadge status={o.paymentStatus} />
                  {o.payments[0] && <span className="text-xs text-ink-soft">{PAYMENT_METHOD_LABELS[o.payments[0].method]}</span>}
                </div>
                <div className="flex flex-wrap gap-2">
                  {o.paymentStatus === "PAID" && (
                    <a href={`/print/receipt/${o.orderNumber}`} target="_blank" rel="noopener" className="btn-secondary !min-h-9 !px-3 text-xs"><Printer className="h-3.5 w-3.5" aria-hidden /> Reprint receipt</a>
                  )}
                  <a href={`/print/ticket/${o.orderNumber}`} target="_blank" rel="noopener" className="btn-secondary !min-h-9 !px-3 text-xs"><Printer className="h-3.5 w-3.5" aria-hidden /> Reprint ticket</a>
                  {pending && <button type="button" onClick={() => setConfirming(pending.id)} className="btn-primary !min-h-9 !px-3 text-xs">Confirm payment</button>}
                  {canCancel && o.status !== "CANCELLED" && o.status !== "COMPLETED" && (
                    <button type="button" onClick={() => cancelOrder(o.id)} className="btn-ghost !min-h-9 !px-3 text-xs text-danger">Cancel</button>
                  )}
                </div>
                {pending && confirming === pending.id && (
                  <div className="flex gap-2">
                    <input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Bank reference / approval code" aria-label="Payment reference" className="input" />
                    <button type="button" disabled={reference.trim().length < 3} onClick={() => confirmPayment(pending.id)} className="btn-primary">Confirm</button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </aside>
    </div>
  );
}
