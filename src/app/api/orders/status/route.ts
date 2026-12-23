import { NextResponse } from "next/server";
import { clientIp, handleApiError } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { getCustomerOrderView } from "@/lib/order-view";

/** Polled by the order page. Uses the private tracking code from the customer's own link. */
export async function GET(request: Request) {
  try {
    await rateLimit(`status:${clientIp(request)}`, 60, 60);
    const params = new URL(request.url).searchParams;
    const orderNumber = (params.get("orderNumber") ?? "").toUpperCase();
    const code = params.get("code") ?? "";
    const order = orderNumber && code ? await getCustomerOrderView({ orderNumber, trackingCode: code }) : null;
    if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });
    return NextResponse.json(order, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return handleApiError(error);
  }
}
