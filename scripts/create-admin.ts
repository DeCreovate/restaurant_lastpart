/**
 * Creates the FIRST administrator (a Supabase login + a matching Staff row).
 * Run once, from your own computer:
 *
 *   npm run create-admin -- "Your Name" you@example.com "a-long-password"
 *
 * After that, sign in at /login and add the rest of your staff in Admin > Staff.
 */
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

config({ path: ".env.local" });
config();

async function main() {
  const [fullName, email, password] = process.argv.slice(2);
  if (!fullName || !email || !password) {
    console.error('Usage: npm run create-admin -- "Full Name" email@example.com "password"');
    process.exit(1);
  }
  if (password.length < 10) {
    console.error("Password must be at least 10 characters.");
    process.exit(1);
  }

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

  try {
    const { data, error } = await supabase.auth.admin.createUser({ email, password, email_confirm: true });
    if (error || !data.user) throw new Error(error?.message ?? "Could not create the login.");

    await db.staff.create({
      data: { authUserId: data.user.id, email: email.toLowerCase(), fullName, role: "ADMIN" },
    });
    console.log(`Administrator created: ${email}. You can now sign in at /login.`);
  } finally {
    await db.$disconnect();
  }
}

main().catch((e) => { console.error("Failed:", e.message); process.exit(1); });
