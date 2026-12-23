import { notFound } from "next/navigation";
import { loadPrintableOrder } from "@/lib/print-data";
import { PrintShell } from "@/components/print/PrintShell";
import { ORDER_TYPE_LABELS } from "@/lib/constants";

export const dynamic = "force-dynamic";
export const metadata = { title: "Kitchen ticket", robots: { index: false } };

/** Kitchen ticket: big order number, items, extras and notes. Staff only. */
export default async function KitchenTicketPage({
  params,
  searchParams,
}: {
  params: Promise<{ orderNumber: string }>;
  searchParams: Promise<{ auto?: string }>;
}) {
  const { orderNumber } = await params;
  const { auto } = await searchParams;
  const data = await loadPrintableOrder({ orderNumber, kind: "ticket" });
  if (!data) notFound();
  const { order } = data;
  const received = order.createdAt.toLocaleString("en-NG", { dateStyle: "short", timeStyle: "short" });

  return (
    <PrintShell autoPrint={auto === "1"}>
      <p className="text-center text-xs font-bold uppercase tracking-widest">Kitchen ticket</p>
      <p className="my-2 text-center text-4xl font-black tracking-wider">{order.orderNumber}</p>
      <p className="text-center text-base font-bold uppercase">
        {ORDER_TYPE_LABELS[order.type]}{order.table ? ` · Table ${order.table.label}` : ""}
      </p>
      <p className="text-center">Received {received}</p>

      <hr className="my-2 border-dashed border-black" />
      <ul className="space-y-2">
        {order.items.map((item) => (
          <li key={item.id}>
            <p className="text-base font-bold">
              {item.quantity} × {item.nameSnapshot}{item.variationName ? ` (${item.variationName})` : ""}
            </p>
            {(item.extras as { name: string }[]).map((e, i) => <p key={i} className="pl-4">+ {e.name}</p>)}
            {item.instructions && <p className="pl-4 font-bold">NOTE: {item.instructions}</p>}
          </li>
        ))}
      </ul>

      {(order.notes || order.deliveryInstructions) && (
        <>
          <hr className="my-2 border-dashed border-black" />
          {order.notes && <p className="font-bold">ORDER NOTE: {order.notes}</p>}
          {order.deliveryInstructions && <p className="font-bold">DELIVERY: {order.deliveryInstructions}</p>}
        </>
      )}
    </PrintShell>
  );
}
