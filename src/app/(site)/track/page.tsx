"use client";

import { useState } from "react";
import { Loader2, Search } from "lucide-react";
import { OrderProgress, type CustomerOrder } from "@/components/orders/OrderProgress";

/** Customers prove it's their order with the order number AND the phone number they used. */
export default function TrackOrderPage() {
  const [order, setOrder] = useState<CustomerOrder | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setLoading(true);
    setError(null);
    setOrder(null);
    try {
      const response = await fetch("/api/orders/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderNumber: form.get("orderNumber"), phone: form.get("phone") }),
      });
      const body = await response.json();
      if (!response.ok) setError(body.error ?? "Something went wrong.");
      else setOrder(body);
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="container-page max-w-2xl py-10">
      <h1 className="font-display text-4xl font-semibold">Track your order</h1>
      <p className="mt-2 text-ink-soft">Enter your order number and the phone number you used when ordering.</p>

      <form onSubmit={handleSubmit} className="card mt-6 grid gap-4 p-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <div>
          <label htmlFor="orderNumber" className="label">Order number</label>
          <input id="orderNumber" name="orderNumber" required placeholder="1215-K7QD" autoCapitalize="characters" className="input font-mono uppercase" />
        </div>
        <div>
          <label htmlFor="phone" className="label">Phone number</label>
          <input id="phone" name="phone" type="tel" required className="input" />
        </div>
        <button type="submit" disabled={loading} className="btn-primary">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Search className="h-4 w-4" aria-hidden />} Track
        </button>
      </form>

      {error && <p role="alert" className="mt-4 rounded-lg bg-danger/10 p-3 text-sm text-danger">{error}</p>}
      {order && <div className="mt-6"><OrderProgress order={order} /></div>}
    </div>
  );
}
