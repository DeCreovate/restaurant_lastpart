"use client";

import { useEffect, useState } from "react";
import { Banknote, CheckCircle2, CreditCard, Landmark, Loader2, Printer, Smartphone } from "lucide-react";
import { formatNaira, nairaToKobo } from "@/lib/money";
import { PAYMENT_METHOD_LABELS } from "@/lib/constants";

type Method = keyof typeof PAYMENT_METHOD_LABELS;

type CreatedOrder = {
  orderId: string;
  orderNumber: string;
  totalKobo: number;
  changeKobo: number;
  paystackUrl: string | null;
  pendingPaymentId: string | null;
  paymentMethod: Method;
};

const METHOD_ICONS = { CASH: Banknote, BANK_TRANSFER: Landmark, CARD_TERMINAL: CreditCard, PAYSTACK: Smartphone } as const;

/**
 * Takes payment for the order being built on the POS.
 * Cash = paid immediately (amount received is recorded, change is calculated).
 * Transfer / terminal = order is created as UNPAID and must be confirmed with a bank reference.
 * Paystack = customer pays on a Paystack page; we poll until the server verifies it.
 */
export function PosPaymentDialog({
  totalKobo,
  orderPayload,
  onCancel,
  onDone,
}: {
  totalKobo: number;
  orderPayload: Record<string, unknown>;
  onCancel: () => void;
  onDone: () => void;
}) {
  const [method, setMethod] = useState<Method>("CASH");
  const [tendered, setTendered] = useState("");
  const [note, setNote] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<CreatedOrder | null>(null);
  const [paid, setPaid] = useState(false);
  const [reference, setReference] = useState("");

  const tenderedKobo = nairaToKobo(Number(tendered) || 0);
  const quickAmounts = [totalKobo, 100000, 200000, 500000, 1000000].filter((a, i, arr) => a >= totalKobo && arr.indexOf(a) === i);

  async function createOrder() {
    setBusy(true);
    setError(null);
    const payment =
      method === "CASH" ? { method, amountTenderedKobo: tenderedKobo }
      : method === "PAYSTACK" ? { method, email }
      : { method, externalNote: note || null };

    try {
      const response = await fetch("/api/pos/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...orderPayload, payment }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Could not create the order.");
      setCreated(body);
      if (body.paymentMethod === "CASH") setPaid(true);
      if (body.paystackUrl) window.open(body.paystackUrl, "_blank", "noopener");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  // Paystack: ask the server (which asks Paystack) every 4 seconds until it is paid.
  useEffect(() => {
    if (!created?.paystackUrl || paid) return;
    const timer = setInterval(async () => {
      const response = await fetch(`/api/orders/${created.orderId}/payment-status`, { cache: "no-store" }).catch(() => null);
      if (response?.ok && (await response.json()).paymentStatus === "PAID") setPaid(true);
    }, 4000);
    return () => clearInterval(timer);
  }, [created, paid]);

  async function confirmManual() {
    if (!created?.pendingPaymentId) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/pos/payments/${created.pendingPaymentId}/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Could not confirm the payment.");
      setPaid(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function printDoc(kind: "receipt" | "ticket") {
    if (created) window.open(`/print/${kind}/${created.orderNumber}?auto=1`, "_blank");
  }

  async function queueBridge() {
    if (!created) return;
    await Promise.all(
      (["RECEIPT", "KITCHEN_TICKET"] as const).map((type) =>
        fetch("/api/print-jobs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderId: created.orderId, type }),
        })
      )
    );
    setError(null);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4">
      <div role="dialog" aria-modal="true" aria-label="Payment" className="max-h-[95vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5">
        {/* STEP 3: paid */}
        {paid && created ? (
          <div className="text-center">
            <CheckCircle2 className="mx-auto h-14 w-14 text-herb" aria-hidden />
            <h2 className="mt-3 font-display text-2xl font-semibold">Order {created.orderNumber} paid</h2>
            <p className="text-ink-soft">{formatNaira(created.totalKobo)} received</p>
            {created.changeKobo > 0 && (
              <p className="mt-3 rounded-lg bg-accent/20 p-3 text-lg font-bold">Change: {formatNaira(created.changeKobo)}</p>
            )}
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => printDoc("receipt")} className="btn-secondary"><Printer className="h-4 w-4" aria-hidden /> Receipt</button>
              <button type="button" onClick={() => printDoc("ticket")} className="btn-secondary"><Printer className="h-4 w-4" aria-hidden /> Kitchen ticket</button>
            </div>
            <button type="button" onClick={queueBridge} className="mt-2 text-xs text-ink-soft underline">Send to local print bridge (if installed)</button>
            <button type="button" onClick={onDone} className="btn-primary mt-4 w-full !min-h-12">New order</button>
          </div>
        ) : created ? (
          /* STEP 2: waiting for payment */
          <div>
            <h2 className="font-display text-2xl font-semibold">Order {created.orderNumber}</h2>
            <p className="mt-1 text-sm text-ink-soft">Total {formatNaira(created.totalKobo)}. The kitchen will see this order once payment is confirmed.</p>

            {created.paystackUrl ? (
              <div className="mt-5 space-y-3 text-sm">
                <p className="flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Waiting for the customer to pay on Paystack...</p>
                <a href={created.paystackUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary w-full">Reopen payment page</a>
              </div>
            ) : (
              <div className="mt-5 space-y-3">
                <p className="rounded-lg bg-accent/20 p-3 text-sm">
                  {created.paymentMethod === "BANK_TRANSFER"
                    ? "Check your bank app and confirm the money has arrived before continuing."
                    : "Confirm the terminal approved the card payment."}
                </p>
                <label htmlFor="ref" className="label">
                  {created.paymentMethod === "BANK_TRANSFER" ? "Bank transaction reference or sender name" : "Terminal approval code"}
                </label>
                <input id="ref" value={reference} onChange={(e) => setReference(e.target.value)} className="input" />
                <button type="button" disabled={busy || reference.trim().length < 3} onClick={confirmManual} className="btn-primary w-full">
                  {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />} Confirm payment received
                </button>
                <p className="text-xs text-ink-soft">Not confirmed yet? Close this and confirm later from Orders.</p>
              </div>
            )}
            {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
            <button type="button" onClick={onDone} className="btn-ghost mt-3 w-full">Close (payment still pending)</button>
          </div>
        ) : (
          /* STEP 1: choose method */
          <div>
            <h2 className="font-display text-2xl font-semibold">Take payment</h2>
            <p className="mt-1 text-3xl font-bold">{formatNaira(totalKobo)}</p>

            <div className="mt-4 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Payment method">
              {(Object.keys(PAYMENT_METHOD_LABELS) as Method[]).map((m) => {
                const Icon = METHOD_ICONS[m];
                return (
                  <button key={m} type="button" role="radio" aria-checked={method === m} onClick={() => setMethod(m)}
                    className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-lg border text-xs font-semibold ${method === m ? "border-brand bg-brand/5 text-brand" : "border-line hover:bg-sand"}`}>
                    <Icon className="h-5 w-5" aria-hidden /> {PAYMENT_METHOD_LABELS[m]}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 space-y-3">
              {method === "CASH" && (
                <>
                  <label htmlFor="tendered" className="label">Cash received (₦)</label>
                  <input id="tendered" type="number" inputMode="decimal" min={0} value={tendered} onChange={(e) => setTendered(e.target.value)} className="input !min-h-14 text-xl" autoFocus />
                  <div className="flex flex-wrap gap-2">
                    {quickAmounts.map((a) => (
                      <button key={a} type="button" onClick={() => setTendered(String(a / 100))} className="btn-secondary !min-h-10 !px-3">{formatNaira(a)}</button>
                    ))}
                  </div>
                  {tenderedKobo >= totalKobo && <p className="text-lg font-bold text-herb">Change: {formatNaira(tenderedKobo - totalKobo)}</p>}
                </>
              )}
              {(method === "BANK_TRANSFER" || method === "CARD_TERMINAL") && (
                <>
                  <label htmlFor="note" className="label">Note (optional)</label>
                  <input id="note" value={note} onChange={(e) => setNote(e.target.value)} placeholder={method === "BANK_TRANSFER" ? "Sender name" : "Terminal slip number"} className="input" />
                  <p className="text-xs text-ink-soft">The order stays unpaid until you confirm the money arrived in the next step.</p>
                </>
              )}
              {method === "PAYSTACK" && (
                <>
                  <label htmlFor="pemail" className="label">Customer email (for Paystack)</label>
                  <input id="pemail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="input" />
                  <p className="text-xs text-ink-soft">Opens a Paystack page the customer can pay on (card, transfer or USSD).</p>
                </>
              )}
            </div>

            {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button type="button" onClick={onCancel} className="btn-secondary !min-h-12">Back</button>
              <button type="button" onClick={createOrder}
                disabled={busy || (method === "CASH" && tenderedKobo < totalKobo) || (method === "PAYSTACK" && !email.includes("@"))}
                className="btn-primary !min-h-12">
                {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                {method === "CASH" ? "Complete sale" : "Continue"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
