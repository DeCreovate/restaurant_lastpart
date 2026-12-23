import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { ApiError, assertSameOrigin, clientIp, handleApiError } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { startPaystackPayment } from "@/lib/payments";

const schema = z.object({ orderNumber: z.string().trim().max(40), code: z.string().trim().max(40) });

/** Lets a customer pay again after a failed or abandoned payment. Needs the private tracking code. */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await rateLimit(`retry:${clientIp(request)}`, 5, 600);
    const input = schema.parse(await request.json());

    const order = await db.order.findUnique({ where: { orderNumber: input.orderNumber.toUpperCase() } });
    if (!order || order.trackingCode !== input.code || order.source !== "WEBSITE" || !order.customerEmail) {
      throw new ApiError(404, "Order not found.");
    }

    const payment = await startPaystackPayment({
      orderId: order.id,
      email: order.customerEmail,
      callbackPath: "/checkout/callback",
    });
    return NextResponse.json({ authorizationUrl: payment.authorizationUrl });
  } catch (error) {
    return handleApiError(error);
  }
}
