"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { AREA_ACCESS, requireStaff } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { WEEK_DAYS } from "@/lib/constants";
import type { ActionResult } from "@/app/actions/menu";

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM times");
const dayHours = z.object({ open: time, close: time, closed: z.boolean() });

const settingsSchema = z.object({
  name: z.string().trim().min(2).max(80),
  tagline: z.string().trim().max(160),
  logoUrl: z.string().url().max(500).nullable(),
  heroImageUrl: z.string().url().max(500).nullable(),
  address: z.string().trim().min(3).max(200),
  phone: z.string().trim().min(5).max(30),
  email: z.string().trim().email().max(120),
  openingHours: z.object(Object.fromEntries(WEEK_DAYS.map((d) => [d, dayHours])) as Record<(typeof WEEK_DAYS)[number], typeof dayHours>),
  deliveryFeeNaira: z.number().min(0).max(1_000_000),
  minOrderNaira: z.number().min(0).max(1_000_000),
  taxPercent: z.number().min(0).max(50),
  pickupEnabled: z.boolean(),
  deliveryEnabled: z.boolean(),
  isOpen: z.boolean(),
  receiptFooter: z.string().trim().max(200),
  receiptShowLogo: z.boolean(),
  cashierMaxDiscountPercent: z.number().int().min(0).max(100),
});

export type SettingsInput = z.input<typeof settingsSchema>;

export async function saveSettings(input: SettingsInput): Promise<ActionResult> {
  try {
    const staff = await requireStaff(AREA_ACCESS.admin);
    const d = settingsSchema.parse(input);
    const data = {
      name: d.name, tagline: d.tagline, logoUrl: d.logoUrl, heroImageUrl: d.heroImageUrl,
      address: d.address, phone: d.phone, email: d.email, openingHours: d.openingHours,
      deliveryFeeKobo: Math.round(d.deliveryFeeNaira * 100), minOrderKobo: Math.round(d.minOrderNaira * 100),
      taxPercent: d.taxPercent, pickupEnabled: d.pickupEnabled, deliveryEnabled: d.deliveryEnabled,
      isOpen: d.isOpen, receiptFooter: d.receiptFooter, receiptShowLogo: d.receiptShowLogo,
      cashierMaxDiscountPercent: d.cashierMaxDiscountPercent,
    };
    await db.restaurantSettings.upsert({ where: { id: 1 }, create: { id: 1, ...data }, update: data });
    await writeAuditLog({ staffId: staff.id, action: "SETTINGS_UPDATED", entityType: "RestaurantSettings", entityId: "1", details: { isOpen: d.isOpen, taxPercent: d.taxPercent } });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    if (e instanceof z.ZodError) return { ok: false, error: e.issues[0]?.message ?? "Invalid input." };
    if ((e as { status?: number }).status) return { ok: false, error: (e as Error).message };
    console.error(e);
    return { ok: false, error: "Could not save settings." };
  }
}
