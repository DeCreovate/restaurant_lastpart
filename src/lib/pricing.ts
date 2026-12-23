import { db } from "@/lib/db";
import { ApiError } from "@/lib/http";
import type { OrderType } from "@/generated/prisma/client";
import type { Settings } from "@/lib/settings";

/**
 * SERVER-SIDE price calculation. The browser only sends item ids and quantities;
 * prices always come from the database so nobody can tamper with a total.
 */

export type CartLineInput = {
  menuItemId: string;
  variationId?: string | null;
  extraIds: string[];
  quantity: number;
  instructions?: string | null;
};

export type PricedLine = {
  menuItemId: string;
  nameSnapshot: string;
  descriptionSnapshot: string;
  variationName: string | null;
  unitPriceKobo: number;
  quantity: number;
  extras: { name: string; priceKobo: number }[];
  extrasTotalKobo: number;
  lineTotalKobo: number;
  instructions: string | null;
};

export type PricedOrder = {
  lines: PricedLine[];
  subtotalKobo: number;
  discountKobo: number;
  deliveryFeeKobo: number;
  taxKobo: number;
  totalKobo: number;
  promotionId: string | null;
};

export async function priceOrder(params: {
  items: CartLineInput[];
  type: OrderType;
  settings: Settings;
  promoCode?: string | null;
  manualDiscountPercent?: number;
}): Promise<PricedOrder> {
  const { items, type, settings } = params;

  const menuItemIds = [...new Set(items.map((i) => i.menuItemId))];
  const menuItems = await db.menuItem.findMany({
    where: { id: { in: menuItemIds } },
    include: { variations: true, extras: true },
  });
  const byId = new Map(menuItems.map((m) => [m.id, m]));

  const lines: PricedLine[] = items.map((input) => {
    const item = byId.get(input.menuItemId);
    if (!item) throw new ApiError(400, "An item in your order no longer exists.");
    if (!item.isAvailable) throw new ApiError(400, `"${item.name}" is currently unavailable.`);

    let unitPriceKobo = item.priceKobo;
    let variationName: string | null = null;
    if (input.variationId) {
      const variation = item.variations.find((v) => v.id === input.variationId);
      if (!variation) throw new ApiError(400, `Invalid option chosen for "${item.name}".`);
      unitPriceKobo = variation.priceKobo;
      variationName = variation.name;
    }

    const extras = [...new Set(input.extraIds)].map((extraId) => {
      const extra = item.extras.find((e) => e.id === extraId);
      if (!extra || !extra.isAvailable) throw new ApiError(400, `Invalid extra chosen for "${item.name}".`);
      return { name: extra.name, priceKobo: extra.priceKobo };
    });
    const extrasTotalKobo = extras.reduce((sum, e) => sum + e.priceKobo, 0);

    return {
      menuItemId: item.id,
      nameSnapshot: item.name,
      descriptionSnapshot: item.description,
      variationName,
      unitPriceKobo,
      quantity: input.quantity,
      extras,
      extrasTotalKobo,
      lineTotalKobo: (unitPriceKobo + extrasTotalKobo) * input.quantity,
      instructions: input.instructions?.trim() || null,
    };
  });

  const subtotalKobo = lines.reduce((sum, l) => sum + l.lineTotalKobo, 0);

  // ----- Discount: a promo code OR a manual (POS) percentage -----
  let discountKobo = 0;
  let promotionId: string | null = null;

  if (params.promoCode) {
    const now = new Date();
    const promo = await db.promotion.findUnique({ where: { code: params.promoCode.toUpperCase() } });
    const valid =
      promo &&
      promo.isActive &&
      (!promo.startsAt || promo.startsAt <= now) &&
      (!promo.endsAt || promo.endsAt >= now);
    if (!valid) throw new ApiError(400, "That promo code is not valid.");
    if (subtotalKobo < promo.minOrderKobo) {
      throw new ApiError(400, "Your order is below the minimum for that promo code.");
    }
    discountKobo =
      promo.discountType === "PERCENT"
        ? Math.round((subtotalKobo * promo.discountValue) / 100)
        : promo.discountValue;
    promotionId = promo.id;
  } else if (params.manualDiscountPercent) {
    discountKobo = Math.round((subtotalKobo * params.manualDiscountPercent) / 100);
  }
  discountKobo = Math.min(discountKobo, subtotalKobo);

  const taxableKobo = subtotalKobo - discountKobo;
  const taxKobo = Math.round((taxableKobo * settings.taxPercent) / 100);
  const deliveryFeeKobo = type === "DELIVERY" ? settings.deliveryFeeKobo : 0;
  const totalKobo = taxableKobo + taxKobo + deliveryFeeKobo;

  return { lines, subtotalKobo, discountKobo, deliveryFeeKobo, taxKobo, totalKobo, promotionId };
}
