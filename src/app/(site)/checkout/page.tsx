"use client";

import Link from "next/link";
import { useState } from "react";
import { Loader2, Lock } from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";
import { useCartPricing } from "@/components/cart/useCartPricing";
import { OrderSummary } from "@/components/cart/OrderSummary";
import { EmptyState } from "@/components/ui/Spinner";
import { formatNaira } from "@/lib/money";

type FieldErrors = Record<string, string[] | undefined>;

export default function CheckoutPage() {
  const { ready, lines, promoCode } = useCart();
  const [type, setType] = useState<"PICKUP" | "DELIVERY">("PICKUP");
  const { pricing, error: pricingError, loading } = useCartPricing(type);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setFormError(null);
    setFieldErrors({});

    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: form.get("fullName"),
          phone: form.get("phone"),
          email: form.get("email"),
          type,
          deliveryAddress: type === "DELIVERY" ? form.get("deliveryAddress") : null,
          deliveryInstructions: form.get("deliveryInstructions") || null,
          notes: form.get("notes") || null,
          promoCode: promoCode || null,
          items: lines.map((l) => ({
            menuItemId: l.menuItemId,
            variationId: l.variationId,
            extraIds: l.extraIds,
            quantity: l.quantity,
            instructions: l.instructions || null,
          })),
        }),
      });
      const body = await response.json();
      if (!response.ok) {
        setFormError(body.error ?? "Something went wrong.");
        setFieldErrors(body.fields ?? {});
        setSubmitting(false);
        return;
      }
      // Remember the private link so the customer can come back to this order.
      try {
        sessionStorage.setItem("last-order", JSON.stringify({ orderNumber: body.orderNumber, code: body.trackingCode }));
      } catch {
        /* sessionStorage may be unavailable; the callback page also gets the reference from Paystack */
      }
      // Hand over to Paystack's hosted checkout. We never see or store card details.
      window.location.href = body.authorizationUrl;
    } catch {
      setFormError("Could not reach the server. Check your connection and try again.");
      setSubmitting(false);
    }
  }

  if (!ready) return <div className="container-page py-10"><div className="skeleton h-96 w-full" aria-busy="true" /></div>;

  if (lines.length === 0) {
    return (
      <div className="container-page py-14">
        <EmptyState title="Your cart is empty">Add some meals before checking out.
          <div className="mt-5"><Link href="/menu" className="btn-primary">Browse the menu</Link></div>
        </EmptyState>
      </div>
    );
  }

  const fieldError = (name: string) => fieldErrors[name]?.[0];
  const belowMinimum = pricing ? pricing.subtotalKobo - pricing.discountKobo < pricing.minOrderKobo : false;

  return (
    <div className="container-page py-10">
      <h1 className="font-display text-4xl font-semibold">Checkout</h1>
      <form onSubmit={handleSubmit} className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <section className="card p-5">
            <h2 className="font-display text-xl font-semibold">How would you like your order?</h2>
            <div className="mt-4 grid grid-cols-2 gap-3" role="radiogroup" aria-label="Order type">
              {(["PICKUP", "DELIVERY"] as const).map((option) => (
                <label key={option} className="flex min-h-14 cursor-pointer items-center justify-center rounded-lg border border-line px-3 text-sm font-semibold has-[:checked]:border-brand has-[:checked]:bg-brand/5">
                  <input type="radio" name="type" value={option} checked={type === option} onChange={() => setType(option)} className="sr-only" />
                  {option === "PICKUP" ? "Pickup" : "Delivery"}
                </label>
              ))}
            </div>
          </section>

          <section className="card space-y-4 p-5">
            <h2 className="font-display text-xl font-semibold">Your details</h2>
            <div>
              <label htmlFor="fullName" className="label">Full name</label>
              <input id="fullName" name="fullName" required autoComplete="name" className="input" />
              {fieldError("fullName") && <p className="mt-1 text-sm text-danger">{fieldError("fullName")}</p>}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="phone" className="label">Phone number</label>
                <input id="phone" name="phone" type="tel" required autoComplete="tel" placeholder="0803 123 4567" className="input" />
                {fieldError("phone") && <p className="mt-1 text-sm text-danger">{fieldError("phone")}</p>}
              </div>
              <div>
                <label htmlFor="email" className="label">Email</label>
                <input id="email" name="email" type="email" required autoComplete="email" className="input" />
                {fieldError("email") && <p className="mt-1 text-sm text-danger">{fieldError("email")}</p>}
              </div>
            </div>
            {type === "DELIVERY" && (
              <>
                <div>
                  <label htmlFor="deliveryAddress" className="label">Delivery address</label>
                  <textarea id="deliveryAddress" name="deliveryAddress" required rows={2} autoComplete="street-address" className="input py-2" />
                  {fieldError("deliveryAddress") && <p className="mt-1 text-sm text-danger">{fieldError("deliveryAddress")}</p>}
                </div>
                <div>
                  <label htmlFor="deliveryInstructions" className="label">Delivery instructions (optional)</label>
                  <input id="deliveryInstructions" name="deliveryInstructions" maxLength={300} placeholder="Gate colour, landmark, floor..." className="input" />
                </div>
              </>
            )}
            <div>
              <label htmlFor="notes" className="label">Order notes (optional)</label>
              <textarea id="notes" name="notes" rows={2} maxLength={500} className="input py-2" />
            </div>
          </section>
        </div>

        <aside className="card h-fit space-y-5 p-5 lg:sticky lg:top-24">
          <h2 className="font-display text-xl font-semibold">Order summary</h2>
          <ul className="space-y-2 text-sm">
            {lines.map((l) => (
              <li key={l.key} className="flex justify-between gap-3">
                <span>
                  {l.quantity} × {l.name}
                  {l.variationName ? ` (${l.variationName})` : ""}
                  {l.extraNames.length > 0 && <span className="block text-ink-soft">+ {l.extraNames.join(", ")}</span>}
                </span>
                <span className="shrink-0">{formatNaira((l.unitPriceKobo + l.extrasKobo) * l.quantity)}</span>
              </li>
            ))}
          </ul>
          <div className="border-t border-line pt-4">
            <OrderSummary pricing={pricing} loading={loading} />
          </div>

          {(pricingError || formError) && (
            <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">{formError ?? pricingError}</p>
          )}
          {belowMinimum && pricing && (
            <p role="alert" className="rounded-lg bg-accent/20 p-3 text-sm">The minimum order is {formatNaira(pricing.minOrderKobo)}.</p>
          )}

          <button type="submit" disabled={submitting || !pricing || belowMinimum} className="btn-primary w-full">
            {submitting ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Redirecting to payment...</> : <><Lock className="h-4 w-4" aria-hidden /> Pay {pricing ? formatNaira(pricing.totalKobo) : ""} securely</>}
          </button>
          <p className="text-center text-xs text-ink-soft">Payments are processed by Paystack. We never see your card details.</p>
        </aside>
      </form>
    </div>
  );
}
