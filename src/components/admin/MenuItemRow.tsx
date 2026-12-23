"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { deleteMenuItem, setItemAvailability } from "@/app/actions/menu";
import { FoodImage } from "@/components/ui/FoodImage";
import { formatNaira } from "@/lib/money";

export function MenuItemRow({ item }: {
  item: { id: string; name: string; categoryName: string; priceKobo: number; imageUrl: string | null; isAvailable: boolean; isFeatured: boolean; isPopular: boolean };
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <li className="flex flex-wrap items-center gap-3 p-3 text-sm">
      <FoodImage src={item.imageUrl} alt="" className="h-14 w-14 shrink-0 rounded-lg" sizes="56px" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{item.name}</p>
        <p className="text-ink-soft">{item.categoryName} · {formatNaira(item.priceKobo)}
          {item.isFeatured && <span className="badge ml-2 bg-brand/10 text-brand">Featured</span>}
          {item.isPopular && <span className="badge ml-1 bg-accent/30 text-ink">Popular</span>}
        </p>
      </div>
      <label className="flex cursor-pointer items-center gap-2">
        <input type="checkbox" checked={item.isAvailable} disabled={pending} className="h-5 w-5 accent-[#2f5d3a]"
          onChange={(e) => startTransition(async () => { await setItemAvailability(item.id, e.target.checked); router.refresh(); })} />
        {item.isAvailable ? "Available" : "Sold out"}
      </label>
      <Link href={`/admin/menu/${item.id}`} className="btn-secondary !min-h-9 !px-3">Edit</Link>
      <button type="button" disabled={pending} className="btn-ghost !min-h-9 !px-3 text-danger"
        onClick={() => window.confirm(`Delete "${item.name}"? Past orders are not affected.`) && startTransition(async () => { await deleteMenuItem(item.id); router.refresh(); })}>
        Delete
      </button>
    </li>
  );
}
