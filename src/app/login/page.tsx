import { redirect } from "next/navigation";
import { getCurrentStaff, ROLE_HOME } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { Brand } from "@/components/ui/Brand";
import { LoginForm } from "@/components/auth/LoginForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Staff sign in", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; denied?: string }> }) {
  const [staff, settings, { next, denied }] = await Promise.all([getCurrentStaff(), getSettings(), searchParams]);
  if (staff) redirect(ROLE_HOME[staff.role]);

  return (
    <main className="flex flex-1 items-center justify-center bg-sand/60 px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex justify-center"><Brand name={settings.name} logoUrl={settings.logoUrl} /></div>
        <div className="card p-6">
          <h1 className="font-display text-2xl font-semibold">Staff sign in</h1>
          <p className="mt-1 text-sm text-ink-soft">Use the account your manager created for you.</p>
          {denied && (
            <p role="alert" className="mt-4 rounded-lg bg-danger/10 p-3 text-sm text-danger">
              This account is not set up as active staff. Ask an administrator for access.
            </p>
          )}
          <LoginForm next={next} />
        </div>
      </div>
    </main>
  );
}
