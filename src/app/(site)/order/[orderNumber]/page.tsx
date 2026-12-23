import { notFound } from "next/navigation";
import { getCustomerOrderView } from "@/lib/order-view";
import { OrderLive } from "@/components/orders/OrderLive";

export const metadata = { title: "Your order", robots: { index: false } };

/** Private order page: opened from the link we give the customer right after paying (needs ?code=...). */
export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ orderNumber: string }>;
  searchParams: Promise<{ code?: string }>;
}) {
  const { orderNumber } = await params;
  const { code } = await searchParams;
  if (!code) notFound();

  const order = await getCustomerOrderView({ orderNumber: orderNumber.toUpperCase(), trackingCode: code });
  if (!order) notFound();

  return (
    <div className="container-page max-w-2xl py-10">
      <h1 className="font-display text-4xl font-semibold">Your order</h1>
      <div className="mt-6">
        <OrderLive initialOrder={order} code={code} />
      </div>
    </div>
  );
}
