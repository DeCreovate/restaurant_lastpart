import Image from "next/image";
import { notFound } from "next/navigation";
import { loadPrintableOrder } from "@/lib/print-data";
import { PrintShell } from "@/components/print/PrintShell";
import { formatNaira } from "@/lib/money";
import { ORDER_TYPE_LABELS, PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS } from "@/lib/constants";

export const dynamic = "force-dynamic";
export const metadata = { title: "Receipt", robots: { index: false } };

/** Customer receipt. Staff: /print/receipt/ORDER. Customers: add ?code=TRACKINGCODE. Add &auto=1 to print on load. */
export default async function ReceiptPage({
  params,
  searchParams,
}: {
  params: Promise<{ orderNumber: string }>;
  searchParams: Promise<{ code?: string; auto?: string }>;
}) {
  const { orderNumber } = await params;
  const { code, auto } = await searchParams;
  const data = await loadPrintableOrder({ orderNumber, code, kind: "receipt" });
  if (!data) notFound();
  const { order, settings } = data;
  const payment = order.payments[0];
  const when = order.createdAt.toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" });

  return (
    <PrintShell autoPrint={auto === "1"}>
      <header className="text-center">
        {settings.receiptShowLogo && settings.logoUrl && (
          <Image src={settings.logoUrl} alt="" width={56} height={56} className="mx-auto mb-1 h-14 w-14 object-contain grayscale" />
        )}
        <h1 className="text-base font-bold uppercase">{settings.name}</h1>
        <p>{settings.address}</p>
        <p>{settings.phone}</p>
      </header>

      <hr className="my-2 border-dashed border-black" />
      <div className="space-y-0.5">
        <p><b>Order:</b> {order.orderNumber}</p>
        <p><b>Date:</b> {when}</p>
        <p><b>Type:</b> {ORDER_TYPE_LABELS[order.type]}{order.table ? ` (Table ${order.table.label})` : ""}</p>
        <p><b>Customer:</b> {order.customerName}</p>
        {order.customerPhone && <p><b>Phone:</b> {order.customerPhone}</p>}
        {order.deliveryAddress && <p><b>Deliver to:</b> {order.deliveryAddress}</p>}
      </div>

      <hr className="my-2 border-dashed border-black" />
      <table className="w-full">
        <thead>
          <tr className="text-left"><th className="w-8">Qty</th><th>Item</th><th className="text-right">Amount</th></tr>
        </thead>
        <tbody>
          {order.items.map((item) => (
            <tr key={item.id} className="align-top">
              <td>{item.quantity}</td>
              <td>
                {item.nameSnapshot}{item.variationName ? ` (${item.variationName})` : ""}
                <span className="block text-[10px]">@ {formatNaira(item.unitPriceKobo)}</span>
                {(item.extras as { name: string; priceKobo: number }[]).map((e, i) => (
                  <span key={i} className="block text-[10px]">+ {e.name} ({formatNaira(e.priceKobo)})</span>
                ))}
              </td>
              <td className="text-right">{formatNaira(item.lineTotalKobo)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <hr className="my-2 border-dashed border-black" />
      <dl className="space-y-0.5">
        <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatNaira(order.subtotalKobo)}</dd></div>
        {order.discountKobo > 0 && <div className="flex justify-between"><dt>Discount</dt><dd>-{formatNaira(order.discountKobo)}</dd></div>}
        {order.deliveryFeeKobo > 0 && <div className="flex justify-between"><dt>Delivery</dt><dd>{formatNaira(order.deliveryFeeKobo)}</dd></div>}
        {order.taxKobo > 0 && <div className="flex justify-between"><dt>Tax</dt><dd>{formatNaira(order.taxKobo)}</dd></div>}
        <div className="flex justify-between border-t border-black pt-1 text-base font-bold"><dt>TOTAL</dt><dd>{formatNaira(order.totalKobo)}</dd></div>
      </dl>

      <hr className="my-2 border-dashed border-black" />
      <div className="space-y-0.5">
        {payment && <p><b>Paid by:</b> {PAYMENT_METHOD_LABELS[payment.method]}</p>}
        {payment?.method === "CASH" && payment.amountTenderedKobo != null && (
          <>
            <p><b>Cash received:</b> {formatNaira(payment.amountTenderedKobo)}</p>
            <p><b>Change:</b> {formatNaira(payment.changeKobo ?? 0)}</p>
          </>
        )}
        <p><b>Payment status:</b> {PAYMENT_STATUS_LABELS[order.paymentStatus]}</p>
      </div>

      <p className="mt-4 text-center">{settings.receiptFooter}</p>
    </PrintShell>
  );
}
