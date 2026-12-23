import { NextResponse } from "next/server";
import { z } from "zod";
import { AREA_ACCESS, requireStaff } from "@/lib/auth";
import { assertSameOrigin, handleApiError } from "@/lib/http";
import { confirmManualPayment } from "@/lib/payments";

const schema = z.object({
  // Proof that the money arrived: bank transaction ref / sender name, or terminal approval code.
  reference: z.string().trim().min(3, "Enter the bank reference or terminal approval code").max(120),
});

/** Verification step for bank transfer / card terminal payments. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const staff = await requireStaff(AREA_ACCESS.pos);
    const { id } = await params;
    const { reference } = schema.parse(await request.json());
    await confirmManualPayment({ paymentId: id, staffId: staff.id, reference });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
