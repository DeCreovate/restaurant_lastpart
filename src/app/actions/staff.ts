"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/app/actions/menu";

// Staff accounts are ADMIN-only: managers cannot create or promote users.
const roleSchema = z.enum(["ADMIN", "MANAGER", "CASHIER", "KITCHEN"]);

const createSchema = z.object({
  fullName: z.string().trim().min(2, "Enter the staff member's name").max(100),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  password: z.string().min(10, "Password must be at least 10 characters").max(72),
  role: roleSchema,
});

function fail(e: unknown, fallback: string): ActionResult {
  if (e instanceof z.ZodError) return { ok: false, error: e.issues[0]?.message ?? "Invalid input." };
  if ((e as { status?: number }).status) return { ok: false, error: (e as Error).message };
  console.error(e);
  return { ok: false, error: fallback };
}

export async function createStaffMember(input: z.input<typeof createSchema>): Promise<ActionResult> {
  try {
    const admin = await requireStaff(["ADMIN"]);
    const data = createSchema.parse(input);

    const supabase = createSupabaseAdminClient();
    const { data: created, error } = await supabase.auth.admin.createUser({
      email: data.email, password: data.password, email_confirm: true,
    });
    if (error || !created.user) {
      return { ok: false, error: error?.message.includes("already") ? "That email already has an account." : "Could not create the login." };
    }

    try {
      const staff = await db.staff.create({
        data: { authUserId: created.user.id, email: data.email, fullName: data.fullName, role: data.role },
      });
      await writeAuditLog({ staffId: admin.id, action: "STAFF_CREATED", entityType: "Staff", entityId: staff.id, details: { email: data.email, role: data.role } });
    } catch (dbError) {
      // Don't leave an orphan login behind if our own record failed.
      await supabase.auth.admin.deleteUser(created.user.id);
      throw dbError;
    }
    revalidatePath("/admin/staff");
    return { ok: true };
  } catch (e) {
    return fail(e, "Could not create the staff member.");
  }
}

const updateSchema = z.object({ id: z.string().uuid(), role: roleSchema, isActive: z.boolean() });

export async function updateStaffMember(input: z.input<typeof updateSchema>): Promise<ActionResult> {
  try {
    const admin = await requireStaff(["ADMIN"]);
    const data = updateSchema.parse(input);
    const target = await db.staff.findUnique({ where: { id: data.id } });
    if (!target) return { ok: false, error: "Staff member not found." };

    // Safety: never lock everyone out of the admin area.
    const losesAdmin = target.role === "ADMIN" && target.isActive && (data.role !== "ADMIN" || !data.isActive);
    if (losesAdmin) {
      const otherAdmins = await db.staff.count({ where: { role: "ADMIN", isActive: true, id: { not: target.id } } });
      if (otherAdmins === 0) return { ok: false, error: "There must be at least one active administrator." };
    }
    if (target.id === admin.id && !data.isActive) return { ok: false, error: "You cannot deactivate your own account." };

    await db.staff.update({ where: { id: data.id }, data: { role: data.role, isActive: data.isActive } });
    await writeAuditLog({ staffId: admin.id, action: "STAFF_UPDATED", entityType: "Staff", entityId: data.id, details: { role: data.role, isActive: data.isActive } });
    revalidatePath("/admin/staff");
    return { ok: true };
  } catch (e) {
    return fail(e, "Could not update the staff member.");
  }
}

const passwordSchema = z.object({ id: z.string().uuid(), password: z.string().min(10, "Password must be at least 10 characters").max(72) });

export async function resetStaffPassword(input: z.input<typeof passwordSchema>): Promise<ActionResult> {
  try {
    const admin = await requireStaff(["ADMIN"]);
    const data = passwordSchema.parse(input);
    const target = await db.staff.findUnique({ where: { id: data.id } });
    if (!target) return { ok: false, error: "Staff member not found." };
    const { error } = await createSupabaseAdminClient().auth.admin.updateUserById(target.authUserId, { password: data.password });
    if (error) return { ok: false, error: "Could not reset the password." };
    await writeAuditLog({ staffId: admin.id, action: "STAFF_PASSWORD_RESET", entityType: "Staff", entityId: data.id });
    return { ok: true };
  } catch (e) {
    return fail(e, "Could not reset the password.");
  }
}
