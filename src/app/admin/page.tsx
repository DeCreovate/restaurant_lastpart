import { getOverview } from "@/lib/reports";
import { formatNaira } from "@/lib/money";
import { PAYMENT_METHOD_LABELS } from "@/lib/constants";
import { SalesChart } from "@/components/admin/SalesChart";

export default async function AdminOverviewPage() {
  const data = await getOverview();
  const stats = [
    { label: "Today's revenue", value: formatNaira(data.todayRevenueKobo), hint: `${data.todayOrders} paid orders today` },
    { label: "Total sales", value: formatNaira(data.totalSalesKobo), hint: "All paid orders" },
    { label: "Total orders", value: String(data.totalOrders), hint: "Paid, not cancelled" },
    { label: "Pending orders", value: String(data.pendingOrders), hint: "Paid, still in progress" },
    { label: "Completed orders", value: String(data.completedOrders), hint: "All time" },
    { label: "Average order value", value: formatNaira(data.averageOrderKobo), hint: "All paid orders" },
  ];

  return (
    <div className="space-y-8">
      <h1 className="font-display text-3xl font-semibold">Overview</h1>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {stats.map((s) => (
          <div key={s.label} className="card p-4">
            <dt className="text-sm text-ink-soft">{s.label}</dt>
            <dd className="mt-1 text-2xl font-bold">{s.value}</dd>
            <p className="mt-1 text-xs text-ink-soft">{s.hint}</p>
          </div>
        ))}
      </dl>

      <div className="grid gap-6 xl:grid-cols-3">
        <section className="card p-5 xl:col-span-2">
          <h2 className="font-display text-xl font-semibold">Sales, last 7 days</h2>
          <SalesChart data={data.chart} />
        </section>
        <section className="card p-5">
          <h2 className="font-display text-xl font-semibold">Popular meals</h2>
          {data.topItems.length === 0 ? (
            <p className="mt-4 text-sm text-ink-soft">No paid orders yet.</p>
          ) : (
            <ol className="mt-4 space-y-3">
              {data.topItems.map((item, i) => (
                <li key={item.name} className="flex items-center justify-between gap-3 text-sm">
                  <span className="flex items-center gap-3">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-sand text-xs font-bold">{i + 1}</span>
                    {item.name}
                  </span>
                  <span className="text-ink-soft">{item.quantity} sold</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      <section className="card overflow-x-auto p-5">
        <h2 className="font-display text-xl font-semibold">Recent transactions</h2>
        {data.recentPayments.length === 0 ? (
          <p className="mt-4 text-sm text-ink-soft">No payments recorded yet.</p>
        ) : (
          <table className="mt-4 w-full min-w-[520px] text-sm">
            <thead><tr className="border-b border-line text-left text-ink-soft"><th className="py-2 font-medium">Order</th><th className="font-medium">Customer</th><th className="font-medium">Method</th><th className="font-medium">When</th><th className="text-right font-medium">Amount</th></tr></thead>
            <tbody>
              {data.recentPayments.map((p) => (
                <tr key={p.id} className="border-b border-line last:border-0">
                  <td className="py-2 font-mono font-semibold">{p.order.orderNumber}</td>
                  <td>{p.order.customerName}</td>
                  <td>{PAYMENT_METHOD_LABELS[p.method]}</td>
                  <td>{p.paidAt?.toLocaleString("en-NG", { dateStyle: "short", timeStyle: "short" })}</td>
                  <td className="text-right font-semibold">{formatNaira(p.amountKobo)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
