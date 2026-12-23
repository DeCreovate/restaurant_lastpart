import { AREA_ACCESS, requireStaffPage } from "@/lib/auth";
import { KitchenDisplay } from "@/components/kds/KitchenDisplay";

export default async function KdsPage() {
  const staff = await requireStaffPage(AREA_ACCESS.kds);
  return <KitchenDisplay staffName={staff.fullName} role={staff.role} />;
}
