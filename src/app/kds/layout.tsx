import { AREA_ACCESS, requireStaffPage } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Kitchen display", robots: { index: false } };

export default async function KdsLayout({ children }: { children: React.ReactNode }) {
  await requireStaffPage(AREA_ACCESS.kds);
  return <div className="flex h-screen flex-col bg-stone-900 text-white">{children}</div>;
}
