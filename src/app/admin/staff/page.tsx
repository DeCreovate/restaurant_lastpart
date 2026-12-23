import { db } from "@/lib/db";
import { requireStaffPage } from "@/lib/auth";
import { StaffManager } from "@/components/admin/StaffManager";

export default async function AdminStaffPage() {
  const me = await requireStaffPage(["ADMIN"]); // managers cannot manage accounts
  const staff = await db.staff.findMany({ orderBy: { createdAt: "asc" } });
  return (
    <div className="max-w-4xl space-y-6">
      <h1 className="font-display text-3xl font-semibold">Staff</h1>
      <StaffManager meId={me.id} staff={staff.map((s) => ({ id: s.id, fullName: s.fullName, email: s.email, role: s.role, isActive: s.isActive }))} />
    </div>
  );
}
