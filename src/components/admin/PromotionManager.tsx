"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deletePromotion, savePromotion } from "@/app/actions/setup";

type Promo = {
  id?: string; code: string; description: string; discountType: "PERCENT" | "FIXED";
  discountValue: number; minOrderNaira: number; endsAt: string; isActive: boolean;
};
const BLANK: Promo = { code: "", description: "", discountType: "PERCENT", discountValue: 10, minOrderNaira: 0, endsAt: "", isActive: true };

export function PromotionManager({ promotions }: { promotions: (Promo & { id: string })[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<Promo>(BLANK);

  function run(action: () => Promise<{ ok: boolean; error?: string }>, after?: () => void) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (!result.ok) setError(result.error ?? "Failed.");
      else after?.();
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {error && <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">{error}</p>}
      <section className="card divide-y divide-line">
        {promotions.length === 0 && <p className="p-5 text-sm text-ink-soft">No promotions yet.</p>}
        {promotions.map((p) => (
          <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
            <div>
              <p><span className="rounded bg-sand px-2 py-0.5 font-mono font-bold">{p.code}</span> <span className="ml-2 font-semibold">{p.discountType === "PERCENT" ? `${p.discountValue}% off` : `₦${p.discountValue} off`}</span></p>
              <p className="text-ink-soft">{p.description || "No description"}{p.endsAt && ` · ends ${p.endsAt}`}{p.minOrderNaira > 0 && ` · min ₦${p.minOrderNaira}`}</p>
            </div>
            <div className="flex gap-1">
              <button type="button" disabled={pending} className="btn-ghost !min-h-9 !px-3" onClick={() => run(() => savePromotion({ ...p, isActive: !p.isActive }))}>{p.isActive ? "Deactivate" : "Activate"}</button>
              <button type="button" disabled={pending} className="btn-ghost !min-h-9 !px-3" onClick={() => setForm(p)}>Edit</button>
              <button type="button" disabled={pending} className="btn-ghost !min-h-9 !px-3 text-danger" onClick={() => window.confirm(`Delete ${p.code}?`) && run(() => deletePromotion(p.id))}>Delete</button>
            </div>
          </div>
        ))}
      </section>

      <section className="card p-5">
        <h2 className="font-display text-xl font-semibold">{form.id ? "Edit promotion" : "New promotion"}</h2>
        <form className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); run(() => savePromotion(form), () => setForm(BLANK)); }}>
          <div><label htmlFor="p-code" className="label">Code</label><input id="p-code" required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} className="input font-mono" /></div>
          <div><label htmlFor="p-desc" className="label">Description</label><input id="p-desc" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input" /></div>
          <div>
            <label htmlFor="p-type" className="label">Discount type</label>
            <select id="p-type" value={form.discountType} onChange={(e) => setForm({ ...form, discountType: e.target.value as Promo["discountType"] })} className="input">
              <option value="PERCENT">Percentage</option><option value="FIXED">Fixed amount (₦)</option>
            </select>
          </div>
          <div><label htmlFor="p-val" className="label">{form.discountType === "PERCENT" ? "Percent off" : "Naira off"}</label><input id="p-val" type="number" min={1} required value={form.discountValue} onChange={(e) => setForm({ ...form, discountValue: Number(e.target.value) })} className="input" /></div>
          <div><label htmlFor="p-min" className="label">Minimum order (₦)</label><input id="p-min" type="number" min={0} value={form.minOrderNaira} onChange={(e) => setForm({ ...form, minOrderNaira: Number(e.target.value) })} className="input" /></div>
          <div><label htmlFor="p-end" className="label">Ends on (optional)</label><input id="p-end" type="date" value={form.endsAt} onChange={(e) => setForm({ ...form, endsAt: e.target.value })} className="input" /></div>
          <div className="flex gap-2 sm:col-span-2">
            <button type="submit" disabled={pending} className="btn-primary">Save promotion</button>
            {form.id && <button type="button" className="btn-ghost" onClick={() => setForm(BLANK)}>Cancel edit</button>}
          </div>
        </form>
      </section>
    </div>
  );
}
