import "server-only";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { StaffRole } from "@/generated/prisma/client";

export type CurrentStaff = {
  id: string;
  email: string;
  fullName: string;
  role: StaffRole;
};

/** Returns the signed-in, active staff member, or null. getUser() re-validates the token with Supabase. */
export async function getCurrentStaff(): Promise<CurrentStaff | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;

  const staff = await db.staff.findUnique({ where: { authUserId: data.user.id } });
  if (!staff || !staff.isActive) return null;
  return { id: staff.id, email: staff.email, fullName: staff.fullName, role: staff.role };
}

/** Where each role lands after logging in, and which areas it may use. */
export const ROLE_HOME: Record<StaffRole, string> = {
  ADMIN: "/admin",
  MANAGER: "/admin",
  CASHIER: "/pos",
  KITCHEN: "/kds",
};

export const AREA_ACCESS = {
  admin: ["ADMIN", "MANAGER"],
  pos: ["ADMIN", "MANAGER", "CASHIER"],
  kds: ["ADMIN", "MANAGER", "KITCHEN"],
} as const satisfies Record<string, StaffRole[]>;

/** For pages/layouts: redirect to login (or home) when the user may not be here. */
export async function requireStaffPage(allowed: readonly StaffRole[]): Promise<CurrentStaff> {
  const staff = await getCurrentStaff();
  if (!staff) redirect("/login");
  if (!allowed.includes(staff.role)) redirect(ROLE_HOME[staff.role]);
  return staff;
}

export class AuthError extends Error {
  constructor(
    public status: 401 | 403,
    message: string
  ) {
    super(message);
  }
}

/** For route handlers and server actions: throws AuthError instead of redirecting. */
export async function requireStaff(allowed: readonly StaffRole[]): Promise<CurrentStaff> {
  const staff = await getCurrentStaff();
  if (!staff) throw new AuthError(401, "Please sign in.");
  if (!allowed.includes(staff.role)) throw new AuthError(403, "You do not have permission to do that.");
  return staff;
}
