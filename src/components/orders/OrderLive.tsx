"use client";

import { useEffect, useState } from "react";
import { Loader2, Printer } from "lucide-react";
import { OrderProgress, type CustomerOrder } from "@/components/orders/OrderProgress";

/** Shows an order and refreshes it every few seconds while it is still in progress. */
export function OrderLive({ initialOrder, code }: { initialOrder: CustomerOrder; code: string }) {
  const [order, setOrder] = useState(initialOrder);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const finished = order.status === "COMPLETED" || order.status === "CANCELLED";

  useEffect(() => {
    if (finished) return;
    const interval = setInterval(async () => {
      try {
        const response = await fetch(
          `/api/orders/status?orderNumber=${encodeURIComponent(order.orderNumber)}&code=${encodeURIComponent(code)}`,
          { cache: "no-store" }
        );
        if (response.ok) setOrder(await response.json());
      } catch {
        /* temporary network problem: try again next tick */
      }
    }, 8000);
    return () => clearInterval(interval);
  }, [finished, order.orderNumber, code]);

  async function payAgain() {
    setRetrying(true);
    setError(null);
    try {
      const response = await fetch("/api/orders/retry-payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderNumber: order.orderNumber, code }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      window.location.href = body.authorizationUrl;
    } catch (e) {
      setError((e as Error).message || "Could not start the payment.");
      setRetrying(false);
    }
  }

  return (
    <div className="space-y-4">
      {order.paymentStatus === "PAID" && order.status === "NEW" && (
        <p role="status" className="rounded-lg bg-herb/10 p-4 text-sm text-herb">Payment received. Your order is with our kitchen.</p>
      )}
      {(order.paymentStatus === "FAILED" || order.paymentStatus === "PENDING") && order.status !== "CANCELLED" && (
        <div role="alert" className="rounded-lg bg-accent/20 p-4 text-sm">
          <p className="font-semibold">
            {order.paymentStatus === "FAILED" ? "Your payment did not go through." : "We have not confirmed your payment yet."}
          </p>
          <p className="mt-1">The kitchen will start once payment is confirmed. You can try paying again.</p>
          <button type="button" onClick={payAgain} disabled={retrying} className="btn-primary mt-3">
            {retrying && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />} Pay now
          </button>
          {error && <p className="mt-2 text-danger">{error}</p>}
        </div>
      )}

      <OrderProgress order={order} />

      {order.paymentStatus === "PAID" && (
        <a href={`/print/receipt/${order.orderNumber}?code=${encodeURIComponent(code)}`} target="_blank" rel="noopener" className="btn-secondary w-full">
          <Printer className="h-4 w-4" aria-hidden /> Print receipt
        </a>
      )}
    </div>
  );
}
