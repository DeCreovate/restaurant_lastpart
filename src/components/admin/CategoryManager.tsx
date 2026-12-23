"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteCategory, saveCategory } from "@/app/actions/menu";

type Category = { id: string; name: string; sortOrder: number; isActive: boolean; itemCount: number };

export function CategoryManager({ categories }: { categories: Category[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [newName, setNewName] = useState("");

  function run(action: () => Promise<{ ok: boolean; error?: string }>) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (!result.ok) setError(result.error ?? "Failed.");
      else router.refresh();
    });
  }

  return (
    <section className="card p-5" aria-label="Categories">
      <h2 className="font-display text-xl font-semibold">Categories</h2>
      {error && <p role="alert" className="mt-3 rounded-lg bg-danger/10 p-3 text-sm text-danger">{error}</p>}
      <ul className="mt-4 divide-y divide-line">
        {categories.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
            <span className={c.isActive ? "font-medium" : "text-ink-soft line-through"}>{c.name} <span className="text-ink-soft">({c.itemCount})</span></span>
            <span className="flex gap-1">
              <button type="button" disabled={pending} className="btn-ghost !min-h-9 !px-3"
                onClick={() => run(() => saveCategory({ id: c.id, name: c.name, sortOrder: c.sortOrder, isActive: !c.isActive }))}>
                {c.isActive ? "Hide" : "Show"}
              </button>
              <button type="button" disabled={pending} className="btn-ghost !min-h-9 !px-3"
                onClick={() => {
                  const name = window.prompt("Rename category", c.name);
                  if (name) run(() => saveCategory({ id: c.id, name, sortOrder: c.sortOrder, isActive: c.isActive }));
                }}>Rename</button>
              <button type="button" disabled={pending} className="btn-ghost !min-h-9 !px-3 text-danger"
                onClick={() => window.confirm(`Delete "${c.name}"?`) && run(() => deleteCategory(c.id))}>Delete</button>
            </span>
          </li>
        ))}
      </ul>
      <form className="mt-4 flex gap-2" onSubmit={(e) => {
        e.preventDefault();
        if (!newName.trim()) return;
        run(() => saveCategory({ name: newName, sortOrder: categories.length + 1, isActive: true }));
        setNewName("");
      }}>
        <label htmlFor="new-category" className="sr-only">New category name</label>
        <input id="new-category" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="New category name" className="input" />
        <button type="submit" disabled={pending} className="btn-primary">Add</button>
      </form>
    </section>
  );
}
