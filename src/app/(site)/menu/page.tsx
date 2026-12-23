import type { Metadata } from "next";
import { UtensilsCrossed } from "lucide-react";
import { getMenu } from "@/lib/menu";
import { getSettings } from "@/lib/settings";
import { MenuBrowser } from "@/components/menu/MenuBrowser";
import { EmptyState } from "@/components/ui/Spinner";

export const metadata: Metadata = { title: "Menu" };

export default async function MenuPage() {
  const [{ categories, items }, settings] = await Promise.all([getMenu(), getSettings()]);

  return (
    <div className="container-page py-10">
      <h1 className="font-display text-4xl font-semibold">Our menu</h1>
      <p className="mt-2 text-ink-soft">Choose your favourites, customise them, and order for pickup or delivery.</p>
      <div className="mt-6">
        {items.length === 0 ? (
          <EmptyState icon={<UtensilsCrossed className="h-10 w-10" />} title="The menu is being prepared">
            Please check back soon.
          </EmptyState>
        ) : (
          <MenuBrowser categories={categories} items={items} canOrder={settings.isOpen} />
        )}
      </div>
    </div>
  );
}
