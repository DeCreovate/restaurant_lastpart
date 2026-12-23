"use client";

import { useState, useTransition } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { saveSettings, type SettingsInput } from "@/app/actions/settings";
import { ImageUploader } from "@/components/admin/ImageUploader";
import { WEEK_DAYS, WEEK_DAY_LABELS } from "@/lib/constants";

export function SettingsForm({ initial, currency }: { initial: SettingsInput; currency: string }) {
  const [v, setV] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();
  const set = <K extends keyof SettingsInput>(key: K, value: SettingsInput[K]) => { setV((cur) => ({ ...cur, [key]: value })); setSaved(false); };

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await saveSettings(v);
      if (!result.ok) setError(result.error);
      else setSaved(true);
    });
  }

  const text = (id: keyof SettingsInput, label: string, type = "text") => (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      <input id={id} type={type} value={String(v[id] ?? "")} onChange={(e) => set(id, e.target.value as never)} className="input" />
    </div>
  );
  const num = (id: keyof SettingsInput, label: string, hint?: string) => (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      <input id={id} type="number" min={0} step="any" value={Number(v[id])} onChange={(e) => set(id, Number(e.target.value) as never)} className="input" />
      {hint && <p className="mt-1 text-xs text-ink-soft">{hint}</p>}
    </div>
  );

  return (
    <form onSubmit={submit} className="space-y-6">
      <section className="card space-y-4 p-5">
        <h2 className="font-display text-xl font-semibold">Operating status</h2>
        <label className="flex cursor-pointer items-center gap-3 text-sm">
          <input type="checkbox" checked={v.isOpen} onChange={(e) => set("isOpen", e.target.checked)} className="h-5 w-5 accent-[#2f5d3a]" />
          <span><b>Open for online orders.</b> Untick to stop taking website orders (e.g. when the kitchen is overwhelmed).</span>
        </label>
        <div className="flex flex-wrap gap-6 text-sm">
          <label className="flex cursor-pointer items-center gap-2"><input type="checkbox" checked={v.pickupEnabled} onChange={(e) => set("pickupEnabled", e.target.checked)} className="h-5 w-5" /> Pickup available</label>
          <label className="flex cursor-pointer items-center gap-2"><input type="checkbox" checked={v.deliveryEnabled} onChange={(e) => set("deliveryEnabled", e.target.checked)} className="h-5 w-5" /> Delivery available</label>
        </div>
      </section>

      <section className="card space-y-4 p-5">
        <h2 className="font-display text-xl font-semibold">Branding</h2>
        <div className="grid gap-6 sm:grid-cols-2">
          <ImageUploader label="Logo" folder="branding" value={v.logoUrl} onChange={(url) => set("logoUrl", url)} />
          <ImageUploader label="Homepage hero photo" folder="branding" value={v.heroImageUrl} onChange={(url) => set("heroImageUrl", url)} />
        </div>
        {text("name", "Restaurant name")}
        {text("tagline", "Tagline (shown on the homepage)")}
      </section>

      <section className="card space-y-4 p-5">
        <h2 className="font-display text-xl font-semibold">Contact</h2>
        {text("address", "Address")}
        <div className="grid gap-4 sm:grid-cols-2">{text("phone", "Phone", "tel")}{text("email", "Email", "email")}</div>
      </section>

      <section className="card p-5">
        <h2 className="font-display text-xl font-semibold">Opening hours</h2>
        <p className="text-xs text-ink-soft">Shown on the website. 24-hour times. These do not block orders; use the open/closed switch above for that.</p>
        <div className="mt-4 space-y-2">
          {WEEK_DAYS.map((day) => {
            const h = v.openingHours[day];
            const update = (patch: Partial<typeof h>) => set("openingHours", { ...v.openingHours, [day]: { ...h, ...patch } });
            return (
              <div key={day} className="flex flex-wrap items-center gap-3 text-sm">
                <span className="w-24 font-medium">{WEEK_DAY_LABELS[day]}</span>
                <input aria-label={`${WEEK_DAY_LABELS[day]} opens`} type="time" value={h.open} disabled={h.closed} onChange={(e) => update({ open: e.target.value })} className="input !w-32" />
                <span>to</span>
                <input aria-label={`${WEEK_DAY_LABELS[day]} closes`} type="time" value={h.close} disabled={h.closed} onChange={(e) => update({ close: e.target.value })} className="input !w-32" />
                <label className="flex items-center gap-1.5"><input type="checkbox" checked={h.closed} onChange={(e) => update({ closed: e.target.checked })} /> Closed</label>
              </div>
            );
          })}
        </div>
      </section>

      <section className="card space-y-4 p-5">
        <h2 className="font-display text-xl font-semibold">Pricing</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {num("deliveryFeeNaira", "Delivery charge (₦)")}
          {num("minOrderNaira", "Minimum order (₦)", "Applies to website orders, before delivery fee.")}
          {num("taxPercent", "Tax (%)", "Set 0 if you do not charge tax. Added on top of the discounted subtotal.")}
          {num("cashierMaxDiscountPercent", "Cashier discount limit (%)", "Managers and admins can exceed this.")}
          <div>
            <label htmlFor="currency" className="label">Currency</label>
            <input id="currency" value={currency} disabled className="input" />
            <p className="mt-1 text-xs text-ink-soft">Fixed to Nigerian Naira (NGN) because Paystack is configured for NGN.</p>
          </div>
        </div>
      </section>

      <section className="card space-y-4 p-5">
        <h2 className="font-display text-xl font-semibold">Receipts</h2>
        {text("receiptFooter", "Thank-you message")}
        <label className="flex cursor-pointer items-center gap-2 text-sm"><input type="checkbox" checked={v.receiptShowLogo} onChange={(e) => set("receiptShowLogo", e.target.checked)} className="h-5 w-5" /> Print the logo on receipts</label>
      </section>

      {error && <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">{error}</p>}
      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending} className="btn-primary">{pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />} Save settings</button>
        {saved && <span role="status" className="flex items-center gap-1 text-sm text-herb"><CheckCircle2 className="h-4 w-4" aria-hidden /> Saved</span>}
      </div>
    </form>
  );
}
