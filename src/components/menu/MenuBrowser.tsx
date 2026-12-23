"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { MenuItemCard } from "@/components/menu/MenuItemCard";
import { EmptyState } from "@/components/ui/Spinner";
import type { MenuCategoryView, MenuItemView } from "@/lib/menu-types";

/** Category filter + search over the full menu (filtering happens instantly in the browser). */
export function MenuBrowser({
  categories,
  items,
  canOrder,
}: {
  categories: MenuCategoryView[];
  items: MenuItemView[];
  canOrder: boolean;
}) {
  const [categoryId, setCategoryId] = useState<string>("all");
  const [query, setQuery] = useState("");

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter(
      (item) =>
        (categoryId === "all" || item.categoryId === categoryId) &&
        (!q || item.name.toLowerCase().includes(q) || item.description.toLowerCase().includes(q))
    );
  }, [items, categoryId, query]);

  return (
    <div>
      <div className="sticky top-16 z-30 -mx-4 border-b border-line bg-cream/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search the menu"
            aria-label="Search the menu"
            className="input pl-9"
          />
        </div>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Categories">
          {[{ id: "all", name: "All" }, ...categories].map((c) => (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={categoryId === c.id}
              onClick={() => setCategoryId(c.id)}
              className={`shrink-0 rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
                categoryId === c.id ? "border-brand bg-brand text-white" : "border-line bg-white hover:bg-sand"
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6">
        {visible.length === 0 ? (
          <EmptyState title="Nothing matches your search">Try a different word or choose another category.</EmptyState>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
            {visible.map((item) => (
              <MenuItemCard key={item.id} item={item} canOrder={canOrder} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
