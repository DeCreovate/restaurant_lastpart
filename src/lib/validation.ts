import { z } from "zod";

// Nigerian-friendly phone check: digits, optional +, spaces/dashes allowed. Normalised later.
export const phoneSchema = z
  .string()
  .trim()
  .min(7, "Enter a valid phone number")
  .max(20)
  .regex(/^[+]?[0-9\s-]+$/, "Phone number can only contain digits");

/** Normalise so "0803 123 4567" and "+234 803 123 4567" compare equal. */
export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("234")) return digits.slice(3);
  if (digits.startsWith("0")) return digits.slice(1);
  return digits;
}

export const cartLineSchema = z.object({
  menuItemId: z.string().uuid(),
  variationId: z.string().uuid().nullish(),
  extraIds: z.array(z.string().uuid()).max(20).default([]),
  quantity: z.number().int().min(1).max(50),
  instructions: z.string().trim().max(300).nullish(),
});

export const orderTypeSchema = z.enum(["DINE_IN", "TAKEAWAY", "PICKUP", "DELIVERY"]);

export const checkoutSchema = z
  .object({
    fullName: z.string().trim().min(2, "Enter your full name").max(100),
    phone: phoneSchema,
    email: z.string().trim().email("Enter a valid email").max(200),
    type: z.enum(["PICKUP", "DELIVERY"]),
    deliveryAddress: z.string().trim().max(300).nullish(),
    deliveryInstructions: z.string().trim().max(300).nullish(),
    notes: z.string().trim().max(500).nullish(),
    promoCode: z.string().trim().max(40).nullish(),
    items: z.array(cartLineSchema).min(1, "Your cart is empty").max(50),
  })
  .refine((v) => v.type !== "DELIVERY" || (v.deliveryAddress && v.deliveryAddress.length >= 5), {
    message: "Delivery address is required",
    path: ["deliveryAddress"],
  });

export const posOrderSchema = z
  .object({
    type: orderTypeSchema,
    tableId: z.string().uuid().nullish(),
    customerName: z.string().trim().max(100).default("Walk-in customer"),
    customerPhone: z.string().trim().max(20).default(""),
    deliveryAddress: z.string().trim().max(300).nullish(),
    notes: z.string().trim().max(500).nullish(),
    // Manual discount, in whole percent. Checked against the staff member's limit on the server.
    discountPercent: z.number().int().min(0).max(100).default(0),
    promoCode: z.string().trim().max(40).nullish(),
    items: z.array(cartLineSchema).min(1, "Add at least one item").max(50),
    payment: z.discriminatedUnion("method", [
      z.object({ method: z.literal("CASH"), amountTenderedKobo: z.number().int().min(0) }),
      z.object({ method: z.literal("BANK_TRANSFER"), externalNote: z.string().trim().max(200).nullish() }),
      z.object({ method: z.literal("CARD_TERMINAL"), externalNote: z.string().trim().max(200).nullish() }),
      z.object({ method: z.literal("PAYSTACK"), email: z.string().trim().email() }),
    ]),
  })
  .refine((v) => v.type !== "DINE_IN" || !!v.tableId, { message: "Choose a table", path: ["tableId"] })
  .refine((v) => v.type !== "DELIVERY" || (v.deliveryAddress && v.deliveryAddress.length >= 5), {
    message: "Delivery address is required",
    path: ["deliveryAddress"],
  })
  .refine((v) => v.type !== "DELIVERY" || v.customerPhone.length >= 7, {
    message: "Phone number is required for delivery",
    path: ["customerPhone"],
  });

export const trackSchema = z.object({
  orderNumber: z.string().trim().min(4).max(40).transform((v) => v.toUpperCase()),
  phone: phoneSchema,
});

export const statusUpdateSchema = z.object({
  status: z.enum(["ACCEPTED", "PREPARING", "READY", "OUT_FOR_DELIVERY", "COMPLETED", "CANCELLED"]),
  cancelReason: z.string().trim().min(3).max(300).optional(),
});
