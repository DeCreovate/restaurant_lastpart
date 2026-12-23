import { AREA_ACCESS, requireStaffPage } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "POS", robots: { index: false } };

export default async function PosLayout({ children }: { children: React.ReactNode }) {
  await requireStaffPage(AREA_ACCESS.pos);
  return <div className="flex h-screen flex-col bg-stone-100">{children}</div>;
}
