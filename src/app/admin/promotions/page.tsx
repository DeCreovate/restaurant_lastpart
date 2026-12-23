import { db } from "@/lib/db";
import { PromotionManager } from "@/components/admin/PromotionManager";

export default async function AdminPromotionsPage() {
  const promotions = await db.promotion.findMany({ orderBy: { createdAt: "desc" } });
  return (
    <div className="max-w-4xl space-y-6">
      <h1 className="font-display text-3xl font-semibold">Promotions</h1>
      <p className="text-sm text-ink-soft">Promo codes customers enter at checkout. Active offers also show on the homepage.</p>
      <PromotionManager promotions={promotions.map((p) => ({
        id: p.id, code: p.code, description: p.description, discountType: p.discountType,
        discountValue: p.discountType === "PERCENT" ? p.discountValue : p.discountValue / 100,
        minOrderNaira: p.minOrderKobo / 100, endsAt: p.endsAt ? p.endsAt.toISOString().slice(0, 10) : "", isActive: p.isActive,
      }))} />
    </div>
  );
}
