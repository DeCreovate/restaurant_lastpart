import { Loader2 } from "lucide-react";

export function Spinner({ className = "h-5 w-5" }: { className?: string }) {
  return <Loader2 className={`animate-spin ${className}`} aria-label="Loading" />;
}

export function EmptyState({
  icon,
  title,
  children,
}: {
  icon?: React.ReactNode;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-line bg-white/60 px-6 py-14 text-center">
      {icon && <div className="mb-3 text-ink-soft/60">{icon}</div>}
      <h2 className="font-display text-xl font-semibold">{title}</h2>
      {children && <div className="mt-2 max-w-sm text-sm text-ink-soft">{children}</div>}
    </div>
  );
}
