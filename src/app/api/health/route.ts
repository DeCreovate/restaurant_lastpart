import { NextResponse } from "next/server";
import { db } from "@/lib/db";

// Visit /api/health after deploying to see what is missing.
// It only reports true/false for each setting, never the values themselves.
export const dynamic = "force-dynamic";

const REQUIRED_ENV = [
  "NEXT_PUBLIC_SITE_URL",
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "DATABASE_URL",
  "PAYSTACK_SECRET_KEY",
] as const;

export async function GET() {
  const env = Object.fromEntries(REQUIRED_ENV.map((k) => [k, Boolean(process.env[k])]));

  let database: "ok" | "not-configured" | "tables-missing" | "unreachable" = "not-configured";
  if (process.env.DATABASE_URL) {
    try {
      await db.$queryRaw`SELECT 1`;
      try {
        await db.category.count();
        database = "ok";
      } catch {
        database = "tables-missing"; // run the Prisma migration (see README)
      }
    } catch {
      database = "unreachable"; // wrong URL/password, or not the pooled string
    }
  }

  const healthy = database === "ok" && Object.values(env).every(Boolean);
  return NextResponse.json({ healthy, database, env }, { status: healthy ? 200 : 503 });
}
