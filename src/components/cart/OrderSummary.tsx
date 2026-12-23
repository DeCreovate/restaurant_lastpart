import { formatNaira } from "@/lib/money";
import type { CartPricing } from "@/components/cart/useCartPricing";

/** Totals block shared by the cart and checkout pages. All numbers come from the server. */
export function OrderSummary({ pricing, loading }: { pricing: CartPricing | null; loading: boolean }) {
  if (!pricing) return <div className="skeleton h-32 w-full" aria-busy="true" />;
  return (
    <dl className={`space-y-2 text-sm transition-opacity ${loading ? "opacity-60" : ""}`}>
      <div className="flex justify-between"><dt className="text-ink-soft">Subtotal</dt><dd>{formatNaira(pricing.subtotalKobo)}</dd></div>
      {pricing.discountKobo > 0 && (
        <div className="flex justify-between text-herb"><dt>Discount</dt><dd>-{formatNaira(pricing.discountKobo)}</dd></div>
      )}
      {pricing.deliveryFeeKobo > 0 && (
        <div className="flex justify-between"><dt className="text-ink-soft">Delivery fee</dt><dd>{formatNaira(pricing.deliveryFeeKobo)}</dd></div>
      )}
      {pricing.taxKobo > 0 && (
        <div className="flex justify-between"><dt className="text-ink-soft">Tax</dt><dd>{formatNaira(pricing.taxKobo)}</dd></div>
      )}
      <div className="flex justify-between border-t border-line pt-3 text-base font-semibold">
        <dt>Total</dt><dd>{formatNaira(pricing.totalKobo)}</dd>
      </div>
    </dl>
  );
}
