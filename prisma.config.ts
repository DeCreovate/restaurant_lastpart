import { config } from "dotenv";

// Load .env.local first (Next.js convention), then .env.
config({ path: ".env.local" });
config();
import { defineConfig } from "prisma/config";

// Prisma 7 reads the database URL from here, not from schema.prisma.
// DIRECT_URL (port 5432) is used for migrations; the app itself uses DATABASE_URL (pooled).
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "",
  },
});
