"use client";

import Link from "next/link";
import { useState } from "react";
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";
import { useCartPricing } from "@/components/cart/useCartPricing";
import { OrderSummary } from "@/components/cart/OrderSummary";
import { FoodImage } from "@/components/ui/FoodImage";
import { EmptyState } from "@/components/ui/Spinner";
import { formatNaira } from "@/lib/money";

export default function CartPage() {
  const { ready, lines, setQuantity, removeLine, promoCode, setPromoCode } = useCart();
  const { pricing, error, loading } = useCartPricing("PICKUP");
  const [promoInput, setPromoInput] = useState("");

  if (!ready) {
    return <div className="container-page py-10"><div className="skeleton h-64 w-full" aria-busy="true" /></div>;
  }

  if (lines.length === 0) {
    return (
      <div className="container-page py-14">
        <EmptyState icon={<ShoppingBag className="h-10 w-10" />} title="Your cart is empty">
          Add something delicious from the menu.
          <div className="mt-5"><Link href="/menu" className="btn-primary">Browse the menu</Link></div>
        </EmptyState>
      </div>
    );
  }

  const belowMinimum = pricing ? pricing.subtotalKobo - pricing.discountKobo < pricing.minOrderKobo : false;

  return (
    <div className="container-page py-10">
      <h1 className="font-display text-4xl font-semibold">Your cart</h1>
      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
        <ul className="space-y-3">
          {lines.map((line) => (
            <li key={line.key} className="card flex gap-4 p-3 sm:p-4">
              <FoodImage src={line.imageUrl} alt={line.name} className="h-20 w-20 shrink-0 rounded-lg sm:h-24 sm:w-24" sizes="96px" />
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold">{line.name}</p>
                    {line.variationName && <p className="text-sm text-ink-soft">{line.variationName}</p>}
                    {line.extraNames.length > 0 && <p className="text-sm text-ink-soft">+ {line.extraNames.join(", ")}</p>}
                    {line.instructions && <p className="text-sm italic text-ink-soft">“{line.instructions}”</p>}
                  </div>
                  <button type="button" onClick={() => removeLine(line.key)} aria-label={`Remove ${line.name}`} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-ink-soft hover:bg-sand hover:text-danger">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-auto flex items-center justify-between pt-2">
                  <div className="flex items-center rounded-lg border border-line">
                    <button type="button" aria-label="Decrease quantity" className="flex h-9 w-9 items-center justify-center" onClick={() => setQuantity(line.key, line.quantity - 1)}><Minus className="h-4 w-4" /></button>
                    <span className="w-8 text-center text-sm font-semibold">{line.quantity}</span>
                    <button type="button" aria-label="Increase quantity" className="flex h-9 w-9 items-center justify-center" onClick={() => setQuantity(line.key, line.quantity + 1)}><Plus className="h-4 w-4" /></button>
                  </div>
                  <p className="font-semibold">{formatNaira((line.unitPriceKobo + line.extrasKobo) * line.quantity)}</p>
                </div>
              </div>
            </li>
          ))}
        </ul>

        <aside className="card h-fit space-y-5 p-5 lg:sticky lg:top-24">
          <h2 className="font-display text-xl font-semibold">Order summary</h2>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (promoInput.trim()) setPromoCode(promoInput);
              setPromoInput("");
            }}
            className="flex gap-2"
          >
            <label htmlFor="promo" className="sr-only">Promo code</label>
            <input id="promo" value={promoInput} onChange={(e) => setPromoInput(e.target.value)} placeholder={promoCode ? `Applied: ${promoCode}` : "Promo code"} className="input uppercase" />
            <button type="submit" className="btn-secondary">Apply</button>
          </form>
          {promoCode && (
            <p className="-mt-2 text-sm text-herb">
              Code {promoCode} applied.{" "}
              <button type="button" className="underline" onClick={() => setPromoCode("")}>Remove</button>
            </p>
          )}

          {error && <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">{error}</p>}
          <OrderSummary pricing={pricing} loading={loading} />
          <p className="text-xs text-ink-soft">Delivery fees are added at checkout if you choose delivery.</p>

          {belowMinimum && pricing && (
            <p role="alert" className="rounded-lg bg-accent/20 p-3 text-sm">
              The minimum order is {formatNaira(pricing.minOrderKobo)}. Add a little more to continue.
            </p>
          )}
          <Link
            href="/checkout"
            aria-disabled={!pricing || belowMinimum}
            className={`btn-primary w-full ${!pricing || belowMinimum ? "pointer-events-none opacity-50" : ""}`}
          >
            Continue to checkout
          </Link>
        </aside>
      </div>
    </div>
  );
}
