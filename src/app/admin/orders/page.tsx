import Link from "next/link";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { formatNaira } from "@/lib/money";
import { normalizePhone } from "@/lib/validation";
import { ORDER_TYPE_LABELS, ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from "@/lib/constants";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState } from "@/components/ui/Spinner";

type Search = { q?: string; type?: string; status?: string; payment?: string; from?: string; to?: string; page?: string };
const PAGE_SIZE = 25;

function isOneOf<T extends string>(value: string | undefined, allowed: readonly T[]): value is T {
  return !!value && (allowed as readonly string[]).includes(value);
}

export default async function AdminOrdersPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);

  const where: Prisma.OrderWhereInput = {};
  const q = sp.q?.trim().slice(0, 50);
  if (q) {
    where.OR = [
      { orderNumber: { contains: q.toUpperCase() } },
      { customerName: { contains: q, mode: "insensitive" } },
      { customerPhone: { contains: normalizePhone(q) || q } },
    ];
  }
  if (isOneOf(sp.type, Object.keys(ORDER_TYPE_LABELS) as (keyof typeof ORDER_TYPE_LABELS)[])) where.type = sp.type;
  if (isOneOf(sp.status, Object.keys(ORDER_STATUS_LABELS) as (keyof typeof ORDER_STATUS_LABELS)[])) where.status = sp.status;
  if (isOneOf(sp.payment, Object.keys(PAYMENT_STATUS_LABELS) as (keyof typeof PAYMENT_STATUS_LABELS)[])) where.paymentStatus = sp.payment;

  // Dates are treated as Nigeria local days (UTC+1).
  const createdAt: Prisma.DateTimeFilter = {};
  if (sp.from && /^\d{4}-\d{2}-\d{2}$/.test(sp.from)) createdAt.gte = new Date(`${sp.from}T00:00:00+01:00`);
  if (sp.to && /^\d{4}-\d{2}-\d{2}$/.test(sp.to)) createdAt.lte = new Date(`${sp.to}T23:59:59.999+01:00`);
  if (createdAt.gte || createdAt.lte) where.createdAt = createdAt;

  const [orders, total] = await Promise.all([
    db.order.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE }),
    db.order.count({ where }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const pageLink = (p: number) => {
    const params = new URLSearchParams(Object.entries(sp).filter(([k, v]) => v && k !== "page") as [string, string][]);
    params.set("page", String(p));
    return `/admin/orders?${params}`;
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-semibold">Orders</h1>

      <form className="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6" role="search">
        <div className="lg:col-span-2">
          <label htmlFor="q" className="label">Search</label>
          <input id="q" name="q" defaultValue={sp.q} placeholder="Order no., name or phone" className="input" />
        </div>
        <div>
          <label htmlFor="type" className="label">Type</label>
          <select id="type" name="type" defaultValue={sp.type ?? ""} className="input">
            <option value="">All</option>
            {Object.entries(ORDER_TYPE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="status" className="label">Status</label>
          <select id="status" name="status" defaultValue={sp.status ?? ""} className="input">
            <option value="">All</option>
            {Object.entries(ORDER_STATUS_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="payment" className="label">Payment</label>
          <select id="payment" name="payment" defaultValue={sp.payment ?? ""} className="input">
            <option value="">All</option>
            {Object.entries(PAYMENT_STATUS_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <div><label htmlFor="from" className="label">From</label><input id="from" name="from" type="date" defaultValue={sp.from} className="input" /></div>
        <div><label htmlFor="to" className="label">To</label><input id="to" name="to" type="date" defaultValue={sp.to} className="input" /></div>
        <div className="flex items-end gap-2 lg:col-span-4">
          <button type="submit" className="btn-primary">Apply filters</button>
          <Link href="/admin/orders" className="btn-ghost">Reset</Link>
        </div>
      </form>

      {orders.length === 0 ? (
        <EmptyState title="No orders match">Try changing or clearing the filters.</EmptyState>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-ink-soft">
                <th className="p-3 font-medium">Order</th><th className="font-medium">Customer</th><th className="font-medium">Type</th>
                <th className="font-medium">Status</th><th className="font-medium">Payment</th><th className="font-medium">Placed</th><th className="p-3 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} className="border-b border-line last:border-0 hover:bg-cream">
                  <td className="p-3"><Link href={`/admin/orders/${o.id}`} className="font-mono font-bold text-brand hover:underline">{o.orderNumber}</Link></td>
                  <td>{o.customerName}</td>
                  <td>{ORDER_TYPE_LABELS[o.type]}</td>
                  <td><OrderStatusBadge status={o.status} /></td>
                  <td><PaymentStatusBadge status={o.paymentStatus} /></td>
                  <td className="text-ink-soft">{o.createdAt.toLocaleString("en-NG", { dateStyle: "short", timeStyle: "short" })}</td>
                  <td className="p-3 text-right font-semibold">{formatNaira(o.totalKobo)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <nav className="flex items-center justify-between text-sm" aria-label="Pagination">
        <p className="text-ink-soft">{total} orders · page {page} of {pages}</p>
        <div className="flex gap-2">
          {page > 1 && <Link href={pageLink(page - 1)} className="btn-secondary">Previous</Link>}
          {page < pages && <Link href={pageLink(page + 1)} className="btn-secondary">Next</Link>}
        </div>
      </nav>
    </div>
  );
}
