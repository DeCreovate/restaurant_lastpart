"use client";

import { useEffect, useState } from "react";
import { useCart } from "@/components/cart/CartProvider";

export type CartPricing = {
  lines: { unitPriceKobo: number; extrasTotalKobo: number; lineTotalKobo: number }[];
  subtotalKobo: number;
  discountKobo: number;
  deliveryFeeKobo: number;
  taxKobo: number;
  totalKobo: number;
  minOrderKobo: number;
};

/**
 * Asks the server for the REAL totals whenever the cart, order type or promo changes.
 * (The browser never calculates the amount that gets charged.)
 */
export function useCartPricing(type: "PICKUP" | "DELIVERY") {
  const { ready, lines, promoCode, setPromoCode } = useCart();
  const [pricing, setPricing] = useState<CartPricing | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!ready) return;
    if (lines.length === 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reset when the cart becomes empty
      setPricing(null);
      setError(null);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const response = await fetch("/api/cart/price", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type,
            promoCode: promoCode || null,
            items: lines.map((l) => ({
              menuItemId: l.menuItemId,
              variationId: l.variationId,
              extraIds: l.extraIds,
              quantity: l.quantity,
              instructions: l.instructions || null,
            })),
          }),
          signal: controller.signal,
        });
        const body = await response.json();
        if (!response.ok) {
          setPricing(null);
          setError(body.error ?? "Could not calculate your total.");
          // A bad promo code shouldn't block the whole cart: drop it.
          if (promoCode && /promo/i.test(body.error ?? "")) setPromoCode("");
        } else {
          setPricing(body);
          setError(null);
        }
      } catch (e) {
        if ((e as Error).name !== "AbortError") setError("Could not reach the server. Check your connection.");
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [ready, lines, type, promoCode, setPromoCode]);

  return { pricing, error, loading };
}
