"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { AREA_ACCESS, requireStaff } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import type { ActionResult } from "@/app/actions/menu";

function fail(e: unknown): ActionResult {
  if (e instanceof z.ZodError) return { ok: false, error: e.issues[0]?.message ?? "Invalid input." };
  if ((e as { code?: string }).code === "P2002") return { ok: false, error: "That name or code already exists." };
  if ((e as { status?: number }).status) return { ok: false, error: (e as Error).message };
  console.error(e);
  return { ok: false, error: "Something went wrong." };
}

// ---------- Promotions ----------

const promoSchema = z.object({
  id: z.string().uuid().optional(),
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,20}$/, "Code: 3-20 letters, numbers, - or _"),
  description: z.string().trim().max(200).default(""),
  discountType: z.enum(["PERCENT", "FIXED"]),
  discountValue: z.number().positive("Enter a discount amount").max(10_000_000),
  minOrderNaira: z.number().min(0).default(0),
  endsAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullish().or(z.literal("")),
  isActive: z.boolean(),
}).refine((v) => v.discountType !== "PERCENT" || (Number.isInteger(v.discountValue) && v.discountValue <= 100), { message: "Percent must be a whole number up to 100", path: ["discountValue"] });

export async function savePromotion(input: z.input<typeof promoSchema>): Promise<ActionResult> {
  try {
    const staff = await requireStaff(AREA_ACCESS.admin);
    const d = promoSchema.parse(input);
    const data = {
      code: d.code, description: d.description, discountType: d.discountType,
      // PERCENT: whole percent. FIXED: naira converted to kobo.
      discountValue: d.discountType === "PERCENT" ? d.discountValue : Math.round(d.discountValue * 100),
      minOrderKobo: Math.round(d.minOrderNaira * 100),
      endsAt: d.endsAt ? new Date(`${d.endsAt}T23:59:59+01:00`) : null,
      isActive: d.isActive,
    };
    const saved = d.id ? await db.promotion.update({ where: { id: d.id }, data }) : await db.promotion.create({ data });
    await writeAuditLog({ staffId: staff.id, action: d.id ? "PROMOTION_UPDATED" : "PROMOTION_CREATED", entityType: "Promotion", entityId: saved.id, details: { code: d.code } });
    revalidatePath("/admin/promotions");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function deletePromotion(id: string): Promise<ActionResult> {
  try {
    const staff = await requireStaff(AREA_ACCESS.admin);
    // Orders that used it keep working (relation is optional); deactivate instead if you want to keep the history tidy.
    const used = await db.order.count({ where: { promotionId: id } });
    if (used > 0) {
      await db.promotion.update({ where: { id }, data: { isActive: false } });
      await writeAuditLog({ staffId: staff.id, action: "PROMOTION_DEACTIVATED", entityType: "Promotion", entityId: id });
      revalidatePath("/admin/promotions");
      return { ok: false, error: "This code was already used on orders, so it was deactivated instead of deleted." };
    }
    await db.promotion.delete({ where: { id } });
    await writeAuditLog({ staffId: staff.id, action: "PROMOTION_DELETED", entityType: "Promotion", entityId: id });
    revalidatePath("/admin/promotions");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

// ---------- Dining tables ----------

const tableSchema = z.object({
  id: z.string().uuid().optional(),
  label: z.string().trim().min(1, "Enter a table label").max(20),
  seats: z.number().int().min(1).max(50),
  isActive: z.boolean(),
});

export async function saveTable(input: z.input<typeof tableSchema>): Promise<ActionResult> {
  try {
    const staff = await requireStaff(AREA_ACCESS.admin);
    const d = tableSchema.parse(input);
    const saved = d.id
      ? await db.diningTable.update({ where: { id: d.id }, data: { label: d.label, seats: d.seats, isActive: d.isActive } })
      : await db.diningTable.create({ data: { label: d.label, seats: d.seats, isActive: d.isActive } });
    await writeAuditLog({ staffId: staff.id, action: d.id ? "TABLE_UPDATED" : "TABLE_CREATED", entityType: "DiningTable", entityId: saved.id });
    revalidatePath("/admin/tables");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteTable(id: string): Promise<ActionResult> {
  try {
    const staff = await requireStaff(AREA_ACCESS.admin);
    const used = await db.order.count({ where: { tableId: id } });
    if (used > 0) {
      await db.diningTable.update({ where: { id }, data: { isActive: false } });
      revalidatePath("/admin/tables");
      return { ok: false, error: "This table has order history, so it was hidden instead of deleted." };
    }
    await db.diningTable.delete({ where: { id } });
    await writeAuditLog({ staffId: staff.id, action: "TABLE_DELETED", entityType: "DiningTable", entityId: id });
    revalidatePath("/admin/tables");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
