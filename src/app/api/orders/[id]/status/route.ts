import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/auth";
import { ApiError, assertSameOrigin, handleApiError } from "@/lib/http";
import { statusUpdateSchema } from "@/lib/validation";
import { changeOrderStatus } from "@/lib/orders";

/**
 * Change an order's status (kitchen screen, POS and admin all use this one endpoint).
 * Cancelling is limited to managers and admins and always needs a reason.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const staff = await requireStaff(["ADMIN", "MANAGER", "KITCHEN", "CASHIER"]);
    const { id } = await params;
    const input = statusUpdateSchema.parse(await request.json());

    if (input.status === "CANCELLED" && staff.role !== "ADMIN" && staff.role !== "MANAGER") {
      throw new ApiError(403, "Only a manager or admin can cancel an order.");
    }

    await changeOrderStatus({
      orderId: id,
      to: input.status,
      staffId: staff.id,
      cancelReason: input.cancelReason,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
