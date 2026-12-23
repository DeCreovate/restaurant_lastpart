"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { ORDER_STATUS_LABELS } from "@/lib/constants";

/** Status changes, cancellation (with reason) and manual payment confirmation for one order. */
export function OrderActions({
  orderId, nextStatuses, canCancel, pendingPaymentId, isPaid,
}: {
  orderId: string;
  nextStatuses: string[];
  canCancel: boolean;
  pendingPaymentId: string | null;
  isPaid: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState("");
  const [reference, setReference] = useState("");

  async function post(url: string, payload: unknown) {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Something went wrong.");
      setCancelling(false);
      setReason("");
      setReference("");
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!pendingPaymentId && nextStatuses.length === 0 && !canCancel) return null;

  return (
    <section className="card space-y-4 p-5" aria-label="Order actions">
      <h2 className="font-display text-xl font-semibold">Actions</h2>
      {error && <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">{error}</p>}

      {pendingPaymentId && (
        <div className="space-y-2">
          <p className="text-sm">A transfer or terminal payment is waiting for confirmation. Check the money has arrived, then enter the reference.</p>
          <div className="flex gap-2">
            <input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Bank reference / approval code" aria-label="Payment reference" className="input max-w-sm" />
            <button type="button" disabled={busy || reference.trim().length < 3} onClick={() => post(`/api/pos/payments/${pendingPaymentId}/confirm`, { reference })} className="btn-primary">Confirm payment</button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {nextStatuses.map((s) => (
          <button key={s} type="button" disabled={busy || !isPaid} onClick={() => post(`/api/orders/${orderId}/status`, { status: s })} className="btn-secondary">
            Mark as {ORDER_STATUS_LABELS[s as keyof typeof ORDER_STATUS_LABELS].toLowerCase()}
          </button>
        ))}
        {canCancel && !cancelling && <button type="button" onClick={() => setCancelling(true)} className="btn-ghost text-danger">Cancel order</button>}
        {busy && <Loader2 className="h-5 w-5 animate-spin self-center" aria-label="Working" />}
      </div>
      {!isPaid && nextStatuses.length > 0 && <p className="text-xs text-ink-soft">Status updates unlock once the order is paid.</p>}

      {cancelling && (
        <div className="space-y-2 rounded-lg border border-danger/30 p-3">
          <label htmlFor="reason" className="label">Reason for cancelling (required)</label>
          <input id="reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} className="input" />
          <div className="flex gap-2">
            <button type="button" disabled={busy || reason.trim().length < 3} onClick={() => post(`/api/orders/${orderId}/status`, { status: "CANCELLED", cancelReason: reason })} className="btn-danger">Confirm cancellation</button>
            <button type="button" onClick={() => setCancelling(false)} className="btn-ghost">Keep order</button>
          </div>
        </div>
      )}
    </section>
  );
}
