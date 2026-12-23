"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Minus, Plus, X } from "lucide-react";
import { FoodImage } from "@/components/ui/FoodImage";
import type { CartLine } from "@/components/cart/CartProvider";
import { formatNaira } from "@/lib/money";
import type { MenuItemView } from "@/lib/menu-types";

/** Customisation popup: choose a size, extras, quantity and notes, then add to cart. */
export function ItemDialog({
  item,
  onClose,
  onAdd,
  addLabel = "Add to cart",
}: {
  item: MenuItemView;
  onClose: () => void;
  onAdd: (line: Omit<CartLine, "key">) => void;
  addLabel?: string;
}) {
  const defaultVariation = item.variations.find((v) => v.isDefault) ?? item.variations[0] ?? null;

  const [variationId, setVariationId] = useState<string | null>(defaultVariation?.id ?? null);
  const [extraIds, setExtraIds] = useState<string[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [instructions, setInstructions] = useState("");
  const closeRef = useRef<HTMLButtonElement>(null);

  // Close on Escape, lock page scroll while open, focus the close button for keyboard users.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  const variation = item.variations.find((v) => v.id === variationId) ?? null;
  const unitKobo = variation ? variation.priceKobo : item.priceKobo;
  const chosenExtras = item.extras.filter((e) => extraIds.includes(e.id));
  const extrasKobo = chosenExtras.reduce((sum, e) => sum + e.priceKobo, 0);
  const totalKobo = useMemo(() => (unitKobo + extrasKobo) * quantity, [unitKobo, extrasKobo, quantity]);

  function handleAdd() {
    onAdd({
      menuItemId: item.id,
      name: item.name,
      imageUrl: item.imageUrl,
      variationId: variation?.id ?? null,
      variationName: variation?.name ?? null,
      extraIds,
      extraNames: chosenExtras.map((e) => e.name),
      unitPriceKobo: unitKobo,
      extrasKobo,
      quantity,
      instructions: instructions.trim(),
    });
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Customise ${item.name}`}
        className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-white sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative">
          <FoodImage src={item.imageUrl} alt={item.name} className="h-44 w-full" sizes="512px" />
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 shadow"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          <h2 className="font-display text-2xl font-semibold">{item.name}</h2>
          {item.description && <p className="mt-1 text-sm text-ink-soft">{item.description}</p>}

          {item.variations.length > 0 && (
            <fieldset className="mt-5">
              <legend className="label">Choose an option</legend>
              <div className="space-y-2">
                {item.variations.map((v) => (
                  <label key={v.id} className="flex min-h-11 cursor-pointer items-center justify-between rounded-lg border border-line px-3 has-[:checked]:border-brand has-[:checked]:bg-brand/5">
                    <span className="flex items-center gap-2 text-sm">
                      <input type="radio" name="variation" checked={variationId === v.id} onChange={() => setVariationId(v.id)} className="accent-[#b8321f]" />
                      {v.name}
                    </span>
                    <span className="text-sm font-medium">{formatNaira(v.priceKobo)}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          {item.extras.length > 0 && (
            <fieldset className="mt-5">
              <legend className="label">Add extras</legend>
              <div className="space-y-2">
                {item.extras.map((e) => (
                  <label key={e.id} className="flex min-h-11 cursor-pointer items-center justify-between rounded-lg border border-line px-3 has-[:checked]:border-brand has-[:checked]:bg-brand/5">
                    <span className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={extraIds.includes(e.id)}
                        onChange={(ev) => setExtraIds((cur) => (ev.target.checked ? [...cur, e.id] : cur.filter((id) => id !== e.id)))}
                        className="accent-[#b8321f]"
                      />
                      {e.name}
                    </span>
                    <span className="text-sm text-ink-soft">+{formatNaira(e.priceKobo)}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          <div className="mt-5">
            <label htmlFor="item-notes" className="label">Special instructions</label>
            <textarea id="item-notes" rows={2} maxLength={300} value={instructions} onChange={(e) => setInstructions(e.target.value)} placeholder="e.g. no onions, extra spicy" className="input py-2" />
          </div>
        </div>

        <div className="flex items-center gap-3 border-t border-line p-4">
          <div className="flex items-center rounded-lg border border-line">
            <button type="button" aria-label="Decrease quantity" className="flex h-11 w-11 items-center justify-center" onClick={() => setQuantity((q) => Math.max(1, q - 1))}>
              <Minus className="h-4 w-4" />
            </button>
            <span className="w-8 text-center text-sm font-semibold" aria-live="polite">{quantity}</span>
            <button type="button" aria-label="Increase quantity" className="flex h-11 w-11 items-center justify-center" onClick={() => setQuantity((q) => Math.min(50, q + 1))}>
              <Plus className="h-4 w-4" />
            </button>
          </div>
          <button type="button" onClick={handleAdd} className="btn-primary flex-1">
            {addLabel} · {formatNaira(totalKobo)}
          </button>
        </div>
      </div>
    </div>
  );
}
