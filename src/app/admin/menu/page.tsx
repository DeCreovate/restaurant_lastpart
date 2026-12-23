import Link from "next/link";
import { Plus } from "lucide-react";
import { db } from "@/lib/db";
import { CategoryManager } from "@/components/admin/CategoryManager";
import { MenuItemRow } from "@/components/admin/MenuItemRow";
import { EmptyState } from "@/components/ui/Spinner";

export default async function AdminMenuPage() {
  const categories = await db.category.findMany({
    orderBy: { sortOrder: "asc" },
    include: { items: { orderBy: { sortOrder: "asc" } }, _count: { select: { items: true } } },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-semibold">Menu</h1>
        {categories.length > 0 && <Link href="/admin/menu/new" className="btn-primary"><Plus className="h-4 w-4" aria-hidden /> New meal</Link>}
      </div>

      <div className="grid gap-6 xl:grid-cols-[320px_1fr]">
        <CategoryManager categories={categories.map((c) => ({ id: c.id, name: c.name, sortOrder: c.sortOrder, isActive: c.isActive, itemCount: c._count.items }))} />

        <div className="space-y-6">
          {categories.length === 0 && <EmptyState title="Start by adding a category">Create categories like Burgers or Drinks, then add meals to them.</EmptyState>}
          {categories.map((category) => (
            <section key={category.id} className="card" aria-label={category.name}>
              <h2 className="border-b border-line p-3 font-display text-lg font-semibold">{category.name}</h2>
              {category.items.length === 0 ? (
                <p className="p-4 text-sm text-ink-soft">No meals in this category yet.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {category.items.map((item) => (
                    <MenuItemRow key={item.id} item={{ ...item, categoryName: category.name }} />
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
