import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";

/** Records who did what. Failures here must never break the real action. */
export async function writeAuditLog(entry: {
  staffId: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: Prisma.InputJsonValue;
}) {
  try {
    await db.auditLog.create({
      data: {
        staffId: entry.staffId,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId ?? null,
        details: entry.details,
      },
    });
  } catch (error) {
    console.error("Audit log failed:", error);
  }
}
