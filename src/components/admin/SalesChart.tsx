import { formatNaira } from "@/lib/money";

/** Simple dependency-free bar chart (server-rendered SVG-free HTML/CSS). */
export function SalesChart({ data }: { data: { label: string; totalKobo: number }[] }) {
  const max = Math.max(...data.map((d) => d.totalKobo), 1);
  const hasSales = data.some((d) => d.totalKobo > 0);

  if (!hasSales) return <p className="mt-6 py-10 text-center text-sm text-ink-soft">No sales in the last 7 days.</p>;

  return (
    <div className="mt-6 flex h-52 items-end gap-3" role="img" aria-label={`Daily sales: ${data.map((d) => `${d.label} ${formatNaira(d.totalKobo)}`).join(", ")}`}>
      {data.map((d) => (
        <div key={d.label} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
          <span className="text-[11px] text-ink-soft">{d.totalKobo > 0 ? formatNaira(d.totalKobo) : ""}</span>
          <div className="w-full rounded-t-md bg-brand" style={{ height: `${Math.max((d.totalKobo / max) * 100, d.totalKobo > 0 ? 3 : 0)}%` }} />
          <span className="text-xs font-medium">{d.label}</span>
        </div>
      ))}
    </div>
  );
}
