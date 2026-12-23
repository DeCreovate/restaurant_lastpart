import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { isBridgeAuthorized } from "@/lib/bridge-auth";

const schema = z.object({ status: z.enum(["PRINTED", "FAILED"]), error: z.string().max(300).optional() });

/** The bridge reports whether a job printed. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isBridgeAuthorized(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid body" }, { status: 400 });

  await db.printJob.updateMany({
    where: { id, status: "QUEUED" },
    data: {
      status: parsed.data.status,
      error: parsed.data.error,
      printedAt: parsed.data.status === "PRINTED" ? new Date() : null,
    },
  });
  return NextResponse.json({ ok: true });
}
