"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createStaffMember, resetStaffPassword, updateStaffMember } from "@/app/actions/staff";

type Role = "ADMIN" | "MANAGER" | "CASHIER" | "KITCHEN";
type Member = { id: string; fullName: string; email: string; role: Role; isActive: boolean };

const ROLE_HELP: Record<Role, string> = {
  ADMIN: "Full access, including staff accounts.",
  MANAGER: "Orders, reports, menu and settings.",
  CASHIER: "POS, payments and receipts.",
  KITCHEN: "Kitchen display only.",
};

export function StaffManager({ staff, meId }: { staff: Member[]; meId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [form, setForm] = useState({ fullName: "", email: "", password: "", role: "CASHIER" as Role });

  function run(action: () => Promise<{ ok: boolean; error?: string }>, success?: string, after?: () => void) {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const result = await action();
      if (!result.ok) setError(result.error ?? "Failed.");
      else { if (success) setNotice(success); after?.(); router.refresh(); }
    });
  }

  return (
    <div className="space-y-6">
      {error && <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">{error}</p>}
      {notice && <p role="status" className="rounded-lg bg-herb/10 p-3 text-sm text-herb">{notice}</p>}

      <section className="card overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead><tr className="border-b border-line text-left text-ink-soft"><th className="p-3 font-medium">Name</th><th className="font-medium">Role</th><th className="font-medium">Status</th><th className="p-3 text-right font-medium">Actions</th></tr></thead>
          <tbody>
            {staff.map((m) => (
              <tr key={m.id} className="border-b border-line last:border-0">
                <td className="p-3"><p className="font-semibold">{m.fullName}{m.id === meId && <span className="ml-2 text-xs text-ink-soft">(you)</span>}</p><p className="text-ink-soft">{m.email}</p></td>
                <td>
                  <select aria-label={`Role for ${m.fullName}`} value={m.role} disabled={pending} className="input !w-auto !min-h-9"
                    onChange={(e) => run(() => updateStaffMember({ id: m.id, role: e.target.value as Role, isActive: m.isActive }))}>
                    {(Object.keys(ROLE_HELP) as Role[]).map((r) => <option key={r} value={r}>{r[0] + r.slice(1).toLowerCase()}</option>)}
                  </select>
                </td>
                <td><span className={`badge ${m.isActive ? "bg-herb/15 text-herb" : "bg-stone-200 text-stone-700"}`}>{m.isActive ? "Active" : "Disabled"}</span></td>
                <td className="p-3 text-right">
                  <button type="button" disabled={pending || m.id === meId} className="btn-ghost !min-h-9 !px-3"
                    onClick={() => run(() => updateStaffMember({ id: m.id, role: m.role, isActive: !m.isActive }))}>{m.isActive ? "Disable" : "Enable"}</button>
                  <button type="button" disabled={pending} className="btn-ghost !min-h-9 !px-3"
                    onClick={() => { const password = window.prompt(`New password for ${m.fullName} (min 10 characters)`); if (password) run(() => resetStaffPassword({ id: m.id, password }), "Password updated."); }}>Reset password</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="card p-5">
        <h2 className="font-display text-xl font-semibold">Add a staff member</h2>
        <form className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); run(() => createStaffMember(form), "Staff member created. Share their email and password privately.", () => setForm({ fullName: "", email: "", password: "", role: "CASHIER" })); }}>
          <div><label htmlFor="s-name" className="label">Full name</label><input id="s-name" required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="input" /></div>
          <div><label htmlFor="s-email" className="label">Email</label><input id="s-email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input" /></div>
          <div><label htmlFor="s-pass" className="label">Temporary password</label><input id="s-pass" type="password" required minLength={10} autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="input" /></div>
          <div>
            <label htmlFor="s-role" className="label">Role</label>
            <select id="s-role" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })} className="input">
              {(Object.keys(ROLE_HELP) as Role[]).map((r) => <option key={r} value={r}>{r[0] + r.slice(1).toLowerCase()}</option>)}
            </select>
            <p className="mt-1 text-xs text-ink-soft">{ROLE_HELP[form.role]}</p>
          </div>
          <div className="sm:col-span-2"><button type="submit" disabled={pending} className="btn-primary">Create account</button></div>
        </form>
      </section>
    </div>
  );
}
