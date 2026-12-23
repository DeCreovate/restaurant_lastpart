import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex flex-1 items-center justify-center p-8">
      <div className="max-w-md text-center">
        <p className="text-sm font-semibold uppercase tracking-widest text-brand">404</p>
        <h1 className="mt-2 font-display text-3xl font-semibold">We could not find that page</h1>
        <p className="mt-3 text-ink-soft">The link may be wrong, or the order is private and needs its original link.</p>
        <Link href="/" className="btn-primary mt-6">Back to home</Link>
      </div>
    </main>
  );
}
