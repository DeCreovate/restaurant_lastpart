import { db } from "@/lib/db";
import { requireStaffPage, AREA_ACCESS } from "@/lib/auth";
import { getMenu } from "@/lib/menu";
import { getSettings } from "@/lib/settings";
import { PosTerminal } from "@/components/pos/PosTerminal";

export default async function PosPage() {
  const staff = await requireStaffPage(AREA_ACCESS.pos);
  const [{ categories, items }, settings, tables] = await Promise.all([
    getMenu(),
    getSettings(),
    db.diningTable.findMany({ where: { isActive: true }, orderBy: { label: "asc" }, select: { id: true, label: true } }),
  ]);

  return (
    <PosTerminal
      categories={categories}
      items={items}
      tables={tables}
      staffName={staff.fullName}
      role={staff.role}
      restaurantName={settings.name}
      maxDiscountPercent={staff.role === "CASHIER" ? settings.cashierMaxDiscountPercent : 100}
      deliveryFeeKobo={settings.deliveryFeeKobo}
      taxPercent={settings.taxPercent}
    />
  );
}
