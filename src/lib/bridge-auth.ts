import { timingSafeEqual } from "crypto";

/** Checks the print bridge's secret token (set PRINT_BRIDGE_TOKEN in Vercel). */
export function isBridgeAuthorized(request: Request): boolean {
  const expected = process.env.PRINT_BRIDGE_TOKEN;
  const header = request.headers.get("authorization") ?? "";
  if (!expected || expected.length < 16 || !header.startsWith("Bearer ")) return false;
  const given = Buffer.from(header.slice(7));
  const wanted = Buffer.from(expected);
  return given.length === wanted.length && timingSafeEqual(given, wanted);
}
