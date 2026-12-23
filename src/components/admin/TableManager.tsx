"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteTable, saveTable } from "@/app/actions/setup";

type Table = { id: string; label: string; seats: number; isActive: boolean };

export function TableManager({ tables }: { tables: Table[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [label, setLabel] = useState("");
  const [seats, setSeats] = useState(4);

  function run(action: () => Promise<{ ok: boolean; error?: string }>, after?: () => void) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (!result.ok) setError(result.error ?? "Failed.");
      else after?.();
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {error && <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">{error}</p>}
      <ul className="card divide-y divide-line">
        {tables.length === 0 && <li className="p-5 text-sm text-ink-soft">No tables yet.</li>}
        {tables.map((t) => (
          <li key={t.id} className="flex items-center justify-between gap-3 p-3 text-sm">
            <span className={t.isActive ? "" : "text-ink-soft line-through"}><b>Table {t.label}</b> · {t.seats} seats</span>
            <span className="flex gap-1">
              <button type="button" disabled={pending} className="btn-ghost !min-h-9 !px-3" onClick={() => run(() => saveTable({ ...t, isActive: !t.isActive }))}>{t.isActive ? "Hide" : "Show"}</button>
              <button type="button" disabled={pending} className="btn-ghost !min-h-9 !px-3 text-danger" onClick={() => window.confirm(`Delete table ${t.label}?`) && run(() => deleteTable(t.id))}>Delete</button>
            </span>
          </li>
        ))}
      </ul>
      <form className="card flex flex-wrap items-end gap-3 p-4" onSubmit={(e) => { e.preventDefault(); run(() => saveTable({ label, seats, isActive: true }), () => setLabel("")); }}>
        <div><label htmlFor="t-label" className="label">Label</label><input id="t-label" required value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. 7 or A3" className="input !w-32" /></div>
        <div><label htmlFor="t-seats" className="label">Seats</label><input id="t-seats" type="number" min={1} max={50} value={seats} onChange={(e) => setSeats(Number(e.target.value))} className="input !w-24" /></div>
        <button type="submit" disabled={pending} className="btn-primary">Add table</button>
      </form>
    </div>
  );
}
