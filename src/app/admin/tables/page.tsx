import { db } from "@/lib/db";
import { TableManager } from "@/components/admin/TableManager";

export default async function AdminTablesPage() {
  const tables = await db.diningTable.findMany({ orderBy: { label: "asc" } });
  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="font-display text-3xl font-semibold">Dining tables</h1>
      <p className="text-sm text-ink-soft">Tables appear in the POS when taking dine-in orders.</p>
      <TableManager tables={tables.map((t) => ({ id: t.id, label: t.label, seats: t.seats, isActive: t.isActive }))} />
    </div>
  );
}
