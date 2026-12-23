import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, clientIp, handleApiError } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { cartLineSchema } from "@/lib/validation";
import { getSettings } from "@/lib/settings";
import { priceOrder } from "@/lib/pricing";

const schema = z.object({
  items: z.array(cartLineSchema).min(1).max(50),
  type: z.enum(["PICKUP", "DELIVERY"]).default("PICKUP"),
  promoCode: z.string().trim().max(40).nullish(),
});

/** Returns server-calculated totals so the cart can never show a price the server won't charge. */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await rateLimit(`price:${clientIp(request)}`, 60, 60);
    const input = schema.parse(await request.json());
    const settings = await getSettings();
    const priced = await priceOrder({ items: input.items, type: input.type, settings, promoCode: input.promoCode });
    return NextResponse.json({
      lines: priced.lines.map((l) => ({
        unitPriceKobo: l.unitPriceKobo,
        extrasTotalKobo: l.extrasTotalKobo,
        lineTotalKobo: l.lineTotalKobo,
      })),
      subtotalKobo: priced.subtotalKobo,
      discountKobo: priced.discountKobo,
      deliveryFeeKobo: priced.deliveryFeeKobo,
      taxKobo: priced.taxKobo,
      totalKobo: priced.totalKobo,
      minOrderKobo: settings.minOrderKobo,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
