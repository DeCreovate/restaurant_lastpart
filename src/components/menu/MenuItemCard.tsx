"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { FoodImage } from "@/components/ui/FoodImage";
import { ItemDialog } from "@/components/menu/ItemDialog";
import { useCart } from "@/components/cart/CartProvider";
import { formatNaira } from "@/lib/money";
import { startingPriceKobo, type MenuItemView } from "@/lib/menu-types";

export function MenuItemCard({ item, canOrder = true }: { item: MenuItemView; canOrder?: boolean }) {
  const [open, setOpen] = useState(false);
  const { addLine } = useCart();
  const unavailable = !item.isAvailable;
  const hasOptions = item.variations.length > 0;

  return (
    <>
      <article className={`card flex flex-col overflow-hidden ${unavailable ? "opacity-70" : ""}`}>
        <div className="relative">
          <FoodImage src={item.imageUrl} alt={item.name} className="aspect-[4/3] w-full" />
          <div className="absolute left-2 top-2 flex gap-1.5">
            {item.isPopular && <span className="badge bg-accent text-ink">Popular</span>}
            {item.isFeatured && <span className="badge bg-brand text-white">Featured</span>}
          </div>
          {unavailable && (
            <div className="absolute inset-0 flex items-center justify-center bg-ink/50">
              <span className="badge bg-white text-ink">Sold out</span>
            </div>
          )}
        </div>
        <div className="flex flex-1 flex-col p-4">
          <h3 className="font-display text-lg font-semibold leading-snug">{item.name}</h3>
          <p className="mt-1 line-clamp-2 flex-1 text-sm text-ink-soft">{item.description}</p>
          <div className="mt-3 flex items-center justify-between">
            <p className="font-semibold">
              {hasOptions && <span className="mr-1 text-xs font-normal text-ink-soft">from</span>}
              {formatNaira(startingPriceKobo(item))}
            </p>
            <button
              type="button"
              disabled={unavailable || !canOrder}
              onClick={() => setOpen(true)}
              className="btn-primary !min-h-10 !px-3"
              aria-label={`Add ${item.name} to cart`}
            >
              <Plus className="h-4 w-4" aria-hidden /> Add
            </button>
          </div>
        </div>
      </article>
      {open && <ItemDialog item={item} onClose={() => setOpen(false)} onAdd={addLine} />}
    </>
  );
}
