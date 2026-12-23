"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { saveMenuItem } from "@/app/actions/menu";
import { ImageUploader } from "@/components/admin/ImageUploader";

export type MenuItemFormValues = {
  id?: string;
  categoryId: string;
  name: string;
  description: string;
  priceNaira: number;
  imageUrl: string | null;
  isAvailable: boolean;
  isFeatured: boolean;
  isPopular: boolean;
  variations: { id?: string; name: string; priceNaira: number; isDefault: boolean }[];
  extras: { id?: string; name: string; priceNaira: number; isAvailable: boolean }[];
};

export function MenuItemForm({ initial, categories }: { initial: MenuItemFormValues; categories: { id: string; name: string }[] }) {
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const set = <K extends keyof MenuItemFormValues>(key: K, value: MenuItemFormValues[K]) => setValues((v) => ({ ...v, [key]: value }));

  if (categories.length === 0) {
    return <p className="rounded-lg bg-accent/20 p-4 text-sm">Create a category first, then come back to add meals.</p>;
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await saveMenuItem(values);
      if (!result.ok) setError(result.error);
      else {
        router.push("/admin/menu");
        router.refresh();
      }
    });
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <section className="card space-y-4 p-5">
        <ImageUploader value={values.imageUrl} onChange={(url) => set("imageUrl", url)} label="Meal photo" />
        <div>
          <label htmlFor="name" className="label">Name</label>
          <input id="name" required value={values.name} onChange={(e) => set("name", e.target.value)} className="input" />
        </div>
        <div>
          <label htmlFor="description" className="label">Description</label>
          <textarea id="description" rows={3} maxLength={500} value={values.description} onChange={(e) => set("description", e.target.value)} className="input py-2" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="category" className="label">Category</label>
            <select id="category" value={values.categoryId} onChange={(e) => set("categoryId", e.target.value)} className="input">
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="price" className="label">Base price (₦)</label>
            <input id="price" type="number" min={0} step="1" required value={values.priceNaira} onChange={(e) => set("priceNaira", Number(e.target.value))} className="input" />
            <p className="mt-1 text-xs text-ink-soft">Used when the meal has no size options.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-5 text-sm">
          {([["isAvailable", "Available to order"], ["isFeatured", "Featured on homepage"], ["isPopular", "Mark as popular"]] as const).map(([key, label]) => (
            <label key={key} className="flex cursor-pointer items-center gap-2">
              <input type="checkbox" checked={values[key]} onChange={(e) => set(key, e.target.checked)} className="h-5 w-5 accent-[#b8321f]" /> {label}
            </label>
          ))}
        </div>
      </section>

      <section className="card space-y-3 p-5">
        <div className="flex items-center justify-between">
          <div><h2 className="font-display text-xl font-semibold">Size options</h2><p className="text-xs text-ink-soft">Each option has its own full price, e.g. Regular ₦2500, Large ₦3500.</p></div>
          <button type="button" className="btn-secondary" onClick={() => set("variations", [...values.variations, { name: "", priceNaira: values.priceNaira, isDefault: values.variations.length === 0 }])}><Plus className="h-4 w-4" aria-hidden /> Add</button>
        </div>
        {values.variations.map((v, i) => (
          <div key={i} className="flex flex-wrap items-center gap-2">
            <input aria-label="Option name" placeholder="e.g. Large" value={v.name} onChange={(e) => set("variations", values.variations.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} className="input max-w-48" />
            <input aria-label="Option price" type="number" min={0} value={v.priceNaira} onChange={(e) => set("variations", values.variations.map((x, j) => (j === i ? { ...x, priceNaira: Number(e.target.value) } : x)))} className="input max-w-32" />
            <label className="flex items-center gap-1.5 text-sm"><input type="radio" name="defaultVariation" checked={v.isDefault} onChange={() => set("variations", values.variations.map((x, j) => ({ ...x, isDefault: j === i })))} /> Default</label>
            <button type="button" aria-label="Remove option" className="btn-ghost !px-2 text-danger" onClick={() => set("variations", values.variations.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></button>
          </div>
        ))}
      </section>

      <section className="card space-y-3 p-5">
        <div className="flex items-center justify-between">
          <div><h2 className="font-display text-xl font-semibold">Extras</h2><p className="text-xs text-ink-soft">Optional add-ons, priced on top of the meal.</p></div>
          <button type="button" className="btn-secondary" onClick={() => set("extras", [...values.extras, { name: "", priceNaira: 0, isAvailable: true }])}><Plus className="h-4 w-4" aria-hidden /> Add</button>
        </div>
        {values.extras.map((x, i) => (
          <div key={i} className="flex flex-wrap items-center gap-2">
            <input aria-label="Extra name" placeholder="e.g. Extra chicken" value={x.name} onChange={(e) => set("extras", values.extras.map((y, j) => (j === i ? { ...y, name: e.target.value } : y)))} className="input max-w-48" />
            <input aria-label="Extra price" type="number" min={0} value={x.priceNaira} onChange={(e) => set("extras", values.extras.map((y, j) => (j === i ? { ...y, priceNaira: Number(e.target.value) } : y)))} className="input max-w-32" />
            <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={x.isAvailable} onChange={(e) => set("extras", values.extras.map((y, j) => (j === i ? { ...y, isAvailable: e.target.checked } : y)))} /> Available</label>
            <button type="button" aria-label="Remove extra" className="btn-ghost !px-2 text-danger" onClick={() => set("extras", values.extras.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></button>
          </div>
        ))}
      </section>

      {error && <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">{error}</p>}
      <div className="flex gap-3">
        <button type="submit" disabled={pending} className="btn-primary">{pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />} Save meal</button>
        <button type="button" onClick={() => router.push("/admin/menu")} className="btn-ghost">Cancel</button>
      </div>
    </form>
  );
}
