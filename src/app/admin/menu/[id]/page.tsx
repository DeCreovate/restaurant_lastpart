import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { db } from "@/lib/db";
import { MenuItemForm, type MenuItemFormValues } from "@/components/admin/MenuItemForm";

/** /admin/menu/new creates a meal; /admin/menu/<id> edits one. */
export default async function MenuItemEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const categories = await db.category.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true } });

  let initial: MenuItemFormValues = {
    categoryId: categories[0]?.id ?? "", name: "", description: "", priceNaira: 0, imageUrl: null,
    isAvailable: true, isFeatured: false, isPopular: false, variations: [], extras: [],
  };

  if (id !== "new") {
    const item = await db.menuItem.findUnique({ where: { id }, include: { variations: true, extras: true } });
    if (!item) notFound();
    initial = {
      id: item.id, categoryId: item.categoryId, name: item.name, description: item.description,
      priceNaira: item.priceKobo / 100, imageUrl: item.imageUrl, isAvailable: item.isAvailable,
      isFeatured: item.isFeatured, isPopular: item.isPopular,
      variations: item.variations.map((v) => ({ id: v.id, name: v.name, priceNaira: v.priceKobo / 100, isDefault: v.isDefault })),
      extras: item.extras.map((e) => ({ id: e.id, name: e.name, priceNaira: e.priceKobo / 100, isAvailable: e.isAvailable })),
    };
  }

  return (
    <div className="max-w-3xl space-y-6">
      <Link href="/admin/menu" className="inline-flex items-center gap-1 text-sm text-ink-soft hover:text-ink"><ArrowLeft className="h-4 w-4" aria-hidden /> Menu</Link>
      <h1 className="font-display text-3xl font-semibold">{id === "new" ? "New meal" : `Edit ${initial.name}`}</h1>
      <MenuItemForm initial={initial} categories={categories} />
    </div>
  );
}
