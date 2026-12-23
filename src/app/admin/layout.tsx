import Link from "next/link";
import { AREA_ACCESS, requireStaffPage } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { Brand } from "@/components/ui/Brand";
import { AdminNav } from "@/components/admin/AdminNav";
import { SignOutButton } from "@/components/auth/SignOutButton";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin", robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const staff = await requireStaffPage(AREA_ACCESS.admin);
  const settings = await getSettings();

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="border-b border-line bg-white md:sticky md:top-0 md:h-screen md:w-60 md:shrink-0 md:border-b-0 md:border-r">
        <div className="flex items-center justify-between p-4 md:block">
          <Brand name={settings.name} logoUrl={settings.logoUrl} href="/admin" />
          <p className="mt-0 text-xs text-ink-soft md:mt-2">{staff.fullName} · {staff.role.toLowerCase()}</p>
        </div>
        <AdminNav role={staff.role} />
        <div className="hidden flex-col gap-1 border-t border-line p-3 md:flex">
          <Link href="/pos" className="btn-ghost justify-start">Open POS</Link>
          <Link href="/kds" className="btn-ghost justify-start">Open kitchen display</Link>
          <Link href="/" className="btn-ghost justify-start">View website</Link>
          <SignOutButton className="btn-ghost w-full justify-start" />
        </div>
      </aside>
      <main className="min-w-0 flex-1 bg-cream p-4 sm:p-6 lg:p-8">{children}</main>
    </div>
  );
}
