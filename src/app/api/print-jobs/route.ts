import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { AREA_ACCESS, requireStaff } from "@/lib/auth";
import { ApiError, assertSameOrigin, handleApiError } from "@/lib/http";

const schema = z.object({
  orderId: z.string().uuid(),
  type: z.enum(["RECEIPT", "KITCHEN_TICKET"]),
});

/** Queues a print job for the OPTIONAL local print bridge (see print-bridge/README.md). */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await requireStaff(AREA_ACCESS.pos);
    const input = schema.parse(await request.json());
    const order = await db.order.findUnique({ where: { id: input.orderId }, select: { id: true } });
    if (!order) throw new ApiError(404, "Order not found.");
    const job = await db.printJob.create({ data: { orderId: order.id, type: input.type } });
    return NextResponse.json({ id: job.id });
  } catch (error) {
    return handleApiError(error);
  }
}
