"use client";

import { useEffect } from "react";

/** Catches unexpected errors in any page and shows a friendly message instead of a crash. */
export default function ErrorBoundary({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex flex-1 items-center justify-center p-8">
      <div className="max-w-md text-center">
        <h1 className="font-display text-3xl font-semibold">Something went wrong</h1>
        <p className="mt-3 text-ink-soft">Please try again. If it keeps happening, tell the restaurant team{error.digest ? ` (ref ${error.digest})` : ""}.</p>
        <button type="button" onClick={reset} className="btn-primary mt-6">Try again</button>
      </div>
    </main>
  );
}
