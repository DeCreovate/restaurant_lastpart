import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { AREA_ACCESS, requireStaff } from "@/lib/auth";
import { ApiError, handleApiError } from "@/lib/http";
import { settlePaystackReference } from "@/lib/payments";

/** Used by the POS to watch a Paystack payment: re-checks pending gateway payments with Paystack. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireStaff(AREA_ACCESS.pos);
    const { id } = await params;
    const order = await db.order.findUnique({ where: { id }, include: { payments: true } });
    if (!order) throw new ApiError(404, "Order not found.");

    if (order.paymentStatus !== "PAID") {
      const pending = order.payments.find((p) => p.method === "PAYSTACK" && p.status === "PENDING" && p.reference);
      if (pending?.reference) await settlePaystackReference(pending.reference);
    }
    const fresh = await db.order.findUnique({ where: { id }, select: { paymentStatus: true } });
    return NextResponse.json({ paymentStatus: fresh?.paymentStatus }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return handleApiError(error);
  }
}
