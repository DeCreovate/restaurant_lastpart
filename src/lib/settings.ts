import { db } from "@/lib/db";
import { WEEK_DAYS } from "@/lib/constants";

export type DayHours = { open: string; close: string; closed: boolean };
export type OpeningHours = Record<(typeof WEEK_DAYS)[number], DayHours>;

export const DEFAULT_HOURS: OpeningHours = {
  mon: { open: "08:00", close: "21:00", closed: false },
  tue: { open: "08:00", close: "21:00", closed: false },
  wed: { open: "08:00", close: "21:00", closed: false },
  thu: { open: "08:00", close: "21:00", closed: false },
  fri: { open: "08:00", close: "22:00", closed: false },
  sat: { open: "09:00", close: "22:00", closed: false },
  sun: { open: "11:00", close: "20:00", closed: false },
};

/** Always returns the single settings row, creating it with defaults on first use. */
export async function getSettings() {
  const row = await db.restaurantSettings.upsert({
    where: { id: 1 },
    create: { id: 1, openingHours: DEFAULT_HOURS },
    update: {},
  });
  const hours = { ...DEFAULT_HOURS, ...(row.openingHours as Partial<OpeningHours>) };
  return { ...row, taxPercent: Number(row.taxPercent), openingHours: hours };
}

export type Settings = Awaited<ReturnType<typeof getSettings>>;
