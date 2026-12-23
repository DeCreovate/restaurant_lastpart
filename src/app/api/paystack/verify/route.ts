import { NextResponse } from "next/server";
import { clientIp, handleApiError } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { settlePaystackReference } from "@/lib/payments";

/**
 * Called by the page Paystack redirects the customer to. We IGNORE whatever the
 * redirect says and ask Paystack's servers directly.
 */
export async function GET(request: Request) {
  try {
    await rateLimit(`verify:${clientIp(request)}`, 30, 60);
    const reference = new URL(request.url).searchParams.get("reference");
    if (!reference || reference.length > 100) {
      return NextResponse.json({ error: "Missing payment reference." }, { status: 400 });
    }
    const result = await settlePaystackReference(reference);
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return handleApiError(error);
  }
}
