import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { AREA_ACCESS, requireStaff } from "@/lib/auth";
import { handleApiError } from "@/lib/http";

/**
 * Orders for the kitchen screen: PAID orders that are not finished yet.
 * Kitchen staff only get what they need to cook - no phone numbers or addresses.
 */
export async function GET() {
  try {
    await requireStaff(AREA_ACCESS.kds);
    const orders = await db.order.findMany({
      where: {
        paymentStatus: "PAID",
        status: { in: ["NEW", "ACCEPTED", "PREPARING", "READY"] },
      },
      orderBy: { createdAt: "asc" },
      take: 100,
      include: { items: true, table: { select: { label: true } } },
    });

    return NextResponse.json(
      orders.map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        type: o.type,
        status: o.status,
        source: o.source,
        tableLabel: o.table?.label ?? null,
        firstName: o.customerName.split(" ")[0],
        notes: o.notes,
        deliveryInstructions: o.deliveryInstructions,
        createdAt: o.createdAt.toISOString(),
        items: o.items.map((i) => ({
          id: i.id,
          name: i.nameSnapshot,
          variationName: i.variationName,
          quantity: i.quantity,
          extras: (i.extras as { name: string }[]).map((e) => e.name),
          instructions: i.instructions,
        })),
      })),
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
