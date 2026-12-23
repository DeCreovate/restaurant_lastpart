import { db } from "@/lib/db";
import { ApiError } from "@/lib/http";

/**
 * Fixed-window rate limiter stored in Postgres, so it works across all
 * serverless instances (an in-memory counter would reset on every cold start).
 *
 * Example: await rateLimit(`track:${ip}`, 10, 60) -> max 10 calls per 60 seconds.
 *
 * Times are compared in UTC explicitly: Prisma stores UTC timestamps, whatever the server time zone is.
 * One atomic SQL statement does everything (create, reset an expired window, or
 * increment), so simultaneous requests can never be miscounted.
 */
export async function rateLimit(key: string, maxRequests: number, windowSeconds: number) {
  const rows = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" ("key", "count", "windowStart")
    VALUES (${key}, 1, now() AT TIME ZONE 'utc')
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE
        WHEN "RateLimit"."windowStart" < (now() AT TIME ZONE 'utc') - make_interval(secs => ${windowSeconds})
        THEN 1 ELSE "RateLimit"."count" + 1 END,
      "windowStart" = CASE
        WHEN "RateLimit"."windowStart" < (now() AT TIME ZONE 'utc') - make_interval(secs => ${windowSeconds})
        THEN now() AT TIME ZONE 'utc' ELSE "RateLimit"."windowStart" END
    RETURNING "count"
  `;

  if ((rows[0]?.count ?? 1) > maxRequests) {
    throw new ApiError(429, "Too many requests. Please wait a moment and try again.");
  }
}
