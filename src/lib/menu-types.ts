// Browser-safe menu types and helpers (must NOT import the database).

// Plain, serializable shapes that are safe to pass from server to client components.
export type MenuVariationView = { id: string; name: string; priceKobo: number; isDefault: boolean };
export type MenuExtraView = { id: string; name: string; priceKobo: number };
export type MenuItemView = {
  id: string;
  categoryId: string;
  categoryName: string;
  name: string;
  description: string;
  priceKobo: number;
  imageUrl: string | null;
  isAvailable: boolean;
  isFeatured: boolean;
  isPopular: boolean;
  variations: MenuVariationView[];
  extras: MenuExtraView[];
};
export type MenuCategoryView = { id: string; name: string; slug: string };

/** Price shown on a menu card: the cheapest option. */
export function startingPriceKobo(item: MenuItemView): number {
  if (item.variations.length === 0) return item.priceKobo;
  return Math.min(...item.variations.map((v) => v.priceKobo));
}
