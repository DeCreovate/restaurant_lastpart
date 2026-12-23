/**
 * Optional starter data so the site is not empty on day one.
 * Run with:  npm run db:seed
 * Everything here is PLACEHOLDER content (names, prices, descriptions): edit it in Admin > Menu.
 * Safe to run more than once: it skips anything that already exists.
 */
import { config } from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

config({ path: ".env.local" });
config();

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const db = new PrismaClient({ adapter });

const HOURS = Object.fromEntries(
  ["mon", "tue", "wed", "thu", "fri", "sat", "sun"].map((d) => [d, { open: "08:00", close: "21:00", closed: false }])
);

// Prices are in NAIRA here and converted to kobo below.
type SeedItem = {
  name: string; description: string; price: number; popular?: boolean; featured?: boolean;
  variations?: { name: string; price: number; isDefault?: boolean }[];
  extras?: { name: string; price: number }[];
};
const MENU: { category: string; items: SeedItem[] }[] = [
  { category: "Chicken", items: [
    { name: "Grilled Chicken Quarter", description: "PLACEHOLDER: Flame-grilled chicken with house spice.", price: 3500, popular: true, featured: true,
      variations: [{ name: "Quarter", price: 3500, isDefault: true }, { name: "Half", price: 6200 }], extras: [{ name: "Extra pepper sauce", price: 300 }] },
    { name: "Crispy Chicken Wings (6)", description: "PLACEHOLDER: Crunchy wings with a choice of dip.", price: 3000, featured: true, extras: [{ name: "Extra dip", price: 250 }] },
  ]},
  { category: "Rice and Sides", items: [
    { name: "Jollof Rice", description: "PLACEHOLDER: Smoky party-style jollof.", price: 2200, popular: true,
      variations: [{ name: "Regular", price: 2200, isDefault: true }, { name: "Large", price: 3200 }], extras: [{ name: "Fried plantain", price: 500 }, { name: "Coleslaw", price: 400 }] },
    { name: "Fried Rice", description: "PLACEHOLDER: Vegetable fried rice.", price: 2300 },
  ]},
  { category: "Burgers", items: [
    { name: "Classic Beef Burger", description: "PLACEHOLDER: Beef patty, lettuce, tomato, house sauce.", price: 3200, featured: true, extras: [{ name: "Extra cheese", price: 400 }, { name: "Bacon", price: 600 }] },
    { name: "Chicken Burger", description: "PLACEHOLDER: Crispy chicken fillet with mayo.", price: 3000, popular: true },
  ]},
  { category: "Drinks", items: [
    { name: "Soft Drink (50cl)", description: "PLACEHOLDER: Chilled bottled drink.", price: 600 },
    { name: "Bottled Water", description: "PLACEHOLDER", price: 300 },
    { name: "Fresh Zobo", description: "PLACEHOLDER: Hibiscus drink.", price: 800, popular: true },
  ]},
];

function slugify(t: string) {
  return t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

async function main() {
  await db.restaurantSettings.upsert({ where: { id: 1 }, create: { id: 1, openingHours: HOURS }, update: {} });

  let order = 0;
  for (const group of MENU) {
    const category = await db.category.upsert({
      where: { slug: slugify(group.category) },
      create: { name: group.category, slug: slugify(group.category), sortOrder: order++ },
      update: {},
    });
    for (const item of group.items) {
      const slug = slugify(item.name);
      if (await db.menuItem.findUnique({ where: { slug } })) continue;
      await db.menuItem.create({
        data: {
          categoryId: category.id, name: item.name, slug, description: item.description,
          priceKobo: item.price * 100, isPopular: !!item.popular, isFeatured: !!item.featured,
          variations: { create: (item.variations ?? []).map((v) => ({ name: v.name, priceKobo: v.price * 100, isDefault: !!v.isDefault })) },
          extras: { create: (item.extras ?? []).map((e) => ({ name: e.name, priceKobo: e.price * 100 })) },
        },
      });
    }
  }

  for (const label of ["1", "2", "3", "4", "5", "6"]) {
    await db.diningTable.upsert({ where: { label }, create: { label, seats: 4 }, update: {} });
  }
  await db.promotion.upsert({
    where: { code: "WELCOME10" },
    create: { code: "WELCOME10", description: "PLACEHOLDER: 10% off your order", discountType: "PERCENT", discountValue: 10, minOrderKobo: 300000 },
    update: {},
  });
  console.log("Seed complete: sample menu, 6 tables and a WELCOME10 code created.");
}

main().then(() => db.$disconnect()).catch(async (e) => { console.error(e); await db.$disconnect(); process.exit(1); });
