import { NextResponse } from "next/server";
import { assertSameOrigin, clientIp, handleApiError } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { normalizePhone, trackSchema } from "@/lib/validation";
import { getCustomerOrderView } from "@/lib/order-view";

/** Verification = order number + the phone number used on the order. Wrong guesses get the same vague answer. */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await rateLimit(`track:${clientIp(request)}`, 10, 60);
    const input = trackSchema.parse(await request.json());
    const order = await getCustomerOrderView({
      orderNumber: input.orderNumber,
      phone: normalizePhone(input.phone),
    });
    if (!order) {
      return NextResponse.json(
        { error: "We could not find an order matching those details." },
        { status: 404 }
      );
    }
    return NextResponse.json(order, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return handleApiError(error);
  }
}
