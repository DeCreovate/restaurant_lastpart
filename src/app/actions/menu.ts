"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { AREA_ACCESS, requireStaff } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";

export type ActionResult = { ok: true; id?: string } | { ok: false; error: string };

function slugify(text: string) {
  return text.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "item";
}

/** Returns a slug that no other row of that table is using. */
async function uniqueSlug(base: string, table: "menuItem" | "category", ignoreId?: string) {
  let slug = slugify(base);
  for (let n = 2; n < 50; n++) {
    const found =
      table === "menuItem"
        ? await db.menuItem.findUnique({ where: { slug }, select: { id: true } })
        : await db.category.findUnique({ where: { slug }, select: { id: true } });
    if (!found || found.id === ignoreId) return slug;
    slug = `${slugify(base)}-${n}`;
  }
  return `${slugify(base)}-${Date.now()}`;
}

function fail(error: unknown): ActionResult {
  if (error instanceof z.ZodError) return { ok: false, error: error.issues[0]?.message ?? "Invalid input." };
  if ((error as { status?: number }).status === 403 || (error as { status?: number }).status === 401) {
    return { ok: false, error: (error as Error).message };
  }
  console.error(error);
  return { ok: false, error: "Something went wrong. Please try again." };
}

// ---------- Categories ----------

const categorySchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2, "Category name is too short").max(60),
  sortOrder: z.number().int().min(0).max(1000).default(0),
  isActive: z.boolean().default(true),
});

export async function saveCategory(input: z.input<typeof categorySchema>): Promise<ActionResult> {
  try {
    const staff = await requireStaff(AREA_ACCESS.admin);
    const data = categorySchema.parse(input);
    const slug = await uniqueSlug(data.name, "category", data.id);
    const saved = data.id
      ? await db.category.update({ where: { id: data.id }, data: { name: data.name, slug, sortOrder: data.sortOrder, isActive: data.isActive } })
      : await db.category.create({ data: { name: data.name, slug, sortOrder: data.sortOrder, isActive: data.isActive } });
    await writeAuditLog({ staffId: staff.id, action: data.id ? "CATEGORY_UPDATED" : "CATEGORY_CREATED", entityType: "Category", entityId: saved.id, details: { name: data.name } });
    revalidatePath("/admin/menu");
    return { ok: true, id: saved.id };
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") return { ok: false, error: "A category with that name already exists." };
    return fail(e);
  }
}

export async function deleteCategory(id: string): Promise<ActionResult> {
  try {
    const staff = await requireStaff(AREA_ACCESS.admin);
    const count = await db.menuItem.count({ where: { categoryId: id } });
    if (count > 0) return { ok: false, error: `Move or delete its ${count} meal(s) first, or hide the category instead.` };
    await db.category.delete({ where: { id } });
    await writeAuditLog({ staffId: staff.id, action: "CATEGORY_DELETED", entityType: "Category", entityId: id });
    revalidatePath("/admin/menu");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

// ---------- Menu items ----------

const itemSchema = z.object({
  id: z.string().uuid().optional(),
  categoryId: z.string().uuid("Choose a category"),
  name: z.string().trim().min(2, "Name is too short").max(100),
  description: z.string().trim().max(500).default(""),
  priceNaira: z.number().min(0, "Price cannot be negative").max(10_000_000),
  imageUrl: z.string().url().max(500).nullish().or(z.literal("")),
  isAvailable: z.boolean(),
  isFeatured: z.boolean(),
  isPopular: z.boolean(),
  variations: z.array(z.object({
    id: z.string().uuid().optional(),
    name: z.string().trim().min(1, "Option name is required").max(50),
    priceNaira: z.number().min(0).max(10_000_000),
    isDefault: z.boolean(),
  })).max(10),
  extras: z.array(z.object({
    id: z.string().uuid().optional(),
    name: z.string().trim().min(1, "Extra name is required").max(50),
    priceNaira: z.number().min(0).max(10_000_000),
    isAvailable: z.boolean(),
  })).max(20),
});

export type MenuItemFormInput = z.input<typeof itemSchema>;

export async function saveMenuItem(input: MenuItemFormInput): Promise<ActionResult> {
  try {
    const staff = await requireStaff(AREA_ACCESS.admin);
    const data = itemSchema.parse(input);
    const priceKobo = Math.round(data.priceNaira * 100);
    const slug = await uniqueSlug(data.name, "menuItem", data.id);
    const base = {
      categoryId: data.categoryId,
      name: data.name,
      slug,
      description: data.description,
      priceKobo,
      imageUrl: data.imageUrl || null,
      isAvailable: data.isAvailable,
      isFeatured: data.isFeatured,
      isPopular: data.isPopular,
    };

    // Variations and extras are replaced as a group, inside one transaction.
    const id = await db.$transaction(async (tx) => {
      const item = data.id
        ? await tx.menuItem.update({ where: { id: data.id }, data: base })
        : await tx.menuItem.create({ data: base });
      await tx.menuVariation.deleteMany({ where: { menuItemId: item.id } });
      await tx.menuExtra.deleteMany({ where: { menuItemId: item.id } });
      if (data.variations.length) {
        // Exactly one default option.
        const defaultIndex = Math.max(0, data.variations.findIndex((v) => v.isDefault));
        await tx.menuVariation.createMany({
          data: data.variations.map((v, i) => ({ menuItemId: item.id, name: v.name, priceKobo: Math.round(v.priceNaira * 100), isDefault: i === defaultIndex })),
        });
      }
      if (data.extras.length) {
        await tx.menuExtra.createMany({
          data: data.extras.map((e) => ({ menuItemId: item.id, name: e.name, priceKobo: Math.round(e.priceNaira * 100), isAvailable: e.isAvailable })),
        });
      }
      return item.id;
    });

    await writeAuditLog({ staffId: staff.id, action: data.id ? "MENU_ITEM_UPDATED" : "MENU_ITEM_CREATED", entityType: "MenuItem", entityId: id, details: { name: data.name, priceKobo } });
    revalidatePath("/admin/menu");
    return { ok: true, id };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteMenuItem(id: string): Promise<ActionResult> {
  try {
    const staff = await requireStaff(AREA_ACCESS.admin);
    // Past orders keep their own copy of the name and price, so deleting is safe.
    await db.menuItem.delete({ where: { id } });
    await writeAuditLog({ staffId: staff.id, action: "MENU_ITEM_DELETED", entityType: "MenuItem", entityId: id });
    revalidatePath("/admin/menu");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function setItemAvailability(id: string, isAvailable: boolean): Promise<ActionResult> {
  try {
    const staff = await requireStaff(AREA_ACCESS.admin);
    await db.menuItem.update({ where: { id }, data: { isAvailable } });
    await writeAuditLog({ staffId: staff.id, action: isAvailable ? "MENU_ITEM_AVAILABLE" : "MENU_ITEM_SOLD_OUT", entityType: "MenuItem", entityId: id });
    revalidatePath("/admin/menu");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
