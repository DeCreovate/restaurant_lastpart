import { NextResponse } from "next/server";
import { assertSameOrigin, clientIp, handleApiError, ApiError } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { checkoutSchema, normalizePhone } from "@/lib/validation";
import { getSettings } from "@/lib/settings";
import { priceOrder } from "@/lib/pricing";
import { createOrder } from "@/lib/orders";
import { startPaystackPayment } from "@/lib/payments";

/**
 * Customer checkout.
 * 1. Validate input  2. Re-price everything from the database
 * 3. Save the order as UNPAID  4. Ask Paystack for a checkout link.
 * The kitchen does NOT see the order until payment is verified.
 */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await rateLimit(`checkout:${clientIp(request)}`, 10, 600);

    const input = checkoutSchema.parse(await request.json());
    const settings = await getSettings();

    if (!settings.isOpen) throw new ApiError(409, "We are not taking online orders right now.");
    if (input.type === "PICKUP" && !settings.pickupEnabled) throw new ApiError(409, "Pickup is not available right now.");
    if (input.type === "DELIVERY" && !settings.deliveryEnabled) throw new ApiError(409, "Delivery is not available right now.");

    const priced = await priceOrder({
      items: input.items,
      type: input.type,
      settings,
      promoCode: input.promoCode,
    });

    const subtotalAfterDiscount = priced.subtotalKobo - priced.discountKobo;
    if (subtotalAfterDiscount < settings.minOrderKobo) {
      throw new ApiError(400, `The minimum order is ₦${settings.minOrderKobo / 100}.`);
    }

    const order = await createOrder({
      source: "WEBSITE",
      type: input.type,
      customerName: input.fullName,
      customerPhone: normalizePhone(input.phone),
      customerEmail: input.email,
      deliveryAddress: input.type === "DELIVERY" ? input.deliveryAddress : null,
      deliveryInstructions: input.deliveryInstructions,
      notes: input.notes,
      priced,
    });

    const payment = await startPaystackPayment({
      orderId: order.id,
      email: input.email,
      callbackPath: "/checkout/callback",
    });

    return NextResponse.json({
      orderNumber: order.orderNumber,
      trackingCode: order.trackingCode,
      authorizationUrl: payment.authorizationUrl,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
