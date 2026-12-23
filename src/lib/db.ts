import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

// One Prisma client per serverless instance. We keep it on globalThis so that
// Next.js hot-reloading in development doesn't open a new connection every save.
// DATABASE_URL should be the POOLED Supabase connection (port 6543) on Vercel.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function getClient(): PrismaClient {
  if (globalForPrisma.prisma) return globalForPrisma.prisma;

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set. See .env.example.");
  }
  // max: 1 keeps each serverless function from hogging pooled connections.
  const adapter = new PrismaPg({ connectionString, max: 1 });
  globalForPrisma.prisma = new PrismaClient({ adapter });
  return globalForPrisma.prisma;
}

/**
 * The client is created lazily, on first use (not when the file is imported),
 * so `next build` works even before environment variables are configured.
 */
export const db = new Proxy({} as PrismaClient, {
  get(_target, property) {
    const client = getClient();
    const value = Reflect.get(client, property);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
