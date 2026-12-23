import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { buildPrintText } from "@/lib/receipt-text";
import { isBridgeAuthorized } from "@/lib/bridge-auth";

/** The local print bridge polls this endpoint for queued jobs. */
export async function GET(request: Request) {
  if (!isBridgeAuthorized(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const width = Math.min(Math.max(Number(new URL(request.url).searchParams.get("width")) || 42, 24), 64);
  const jobs = await db.printJob.findMany({
    where: { status: "QUEUED" },
    orderBy: { createdAt: "asc" },
    take: 10,
  });

  const result = [];
  for (const job of jobs) {
    const text = await buildPrintText(job.orderId, job.type, width);
    if (text) result.push({ id: job.id, type: job.type, text });
    else await db.printJob.update({ where: { id: job.id }, data: { status: "FAILED", error: "Order missing" } });
  }
  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}
