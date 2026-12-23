import { db } from "@/lib/db";
import type { MenuCategoryView, MenuItemView } from "@/lib/menu-types";

export async function getMenu(): Promise<{ categories: MenuCategoryView[]; items: MenuItemView[] }> {
  const categories = await db.category.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
    include: {
      items: {
        orderBy: { sortOrder: "asc" },
        include: {
          variations: { orderBy: { priceKobo: "asc" } },
          extras: { where: { isAvailable: true }, orderBy: { priceKobo: "asc" } },
        },
      },
    },
  });

  const items: MenuItemView[] = categories.flatMap((category) =>
    category.items.map((item) => ({
      id: item.id,
      categoryId: category.id,
      categoryName: category.name,
      name: item.name,
      description: item.description,
      priceKobo: item.priceKobo,
      imageUrl: item.imageUrl,
      isAvailable: item.isAvailable,
      isFeatured: item.isFeatured,
      isPopular: item.isPopular,
      variations: item.variations.map((v) => ({
        id: v.id,
        name: v.name,
        priceKobo: v.priceKobo,
        isDefault: v.isDefault,
      })),
      extras: item.extras.map((e) => ({ id: e.id, name: e.name, priceKobo: e.priceKobo })),
    }))
  );

  return {
    categories: categories.map((c) => ({ id: c.id, name: c.name, slug: c.slug })),
    items,
  };
}
