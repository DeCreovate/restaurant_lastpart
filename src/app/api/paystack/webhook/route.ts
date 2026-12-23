import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isValidPaystackSignature } from "@/lib/paystack";
import { settlePaystackReference } from "@/lib/payments";

/**
 * Paystack webhook. In the Paystack dashboard set the URL to:
 *   https://YOUR-DOMAIN/api/paystack/webhook
 *
 * Safety checklist:
 *  - We read the RAW body (needed for the signature) and verify HMAC-SHA512.
 *  - Each event is recorded once (unique key) so repeat deliveries do nothing.
 *  - We still double-check with Paystack's verify API before marking paid.
 */
export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-paystack-signature");

  if (!isValidPaystackSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let event: { event?: string; data?: { reference?: string; id?: number | string } };
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const reference = event.data?.reference;
  if (!event.event || !reference) return NextResponse.json({ received: true });

  // Idempotency: the same event+reference can only be stored once.
  const eventKey = `paystack:${event.event}:${reference}:${event.data?.id ?? ""}`;
  try {
    await db.webhookEvent.create({ data: { provider: "paystack", eventKey } });
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") {
      return NextResponse.json({ received: true, duplicate: true });
    }
    throw error;
  }

  try {
    if (event.event === "charge.success" || event.event === "charge.failed") {
      await settlePaystackReference(reference);
    }
  } catch (error) {
    // Forget this event so Paystack's automatic retry gets processed again.
    await db.webhookEvent.delete({ where: { eventKey } }).catch(() => undefined);
    console.error("Webhook processing failed:", error);
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
