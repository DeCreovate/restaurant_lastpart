import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AuthError } from "@/lib/auth";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}

/** Turns any thrown error into a safe JSON response (no stack traces or internals leak to clients). */
export function handleApiError(error: unknown) {
  if (error instanceof ApiError || error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof ZodError) {
    return NextResponse.json(
      { error: error.issues[0]?.message ?? "Invalid input", fields: error.flatten().fieldErrors },
      { status: 400 }
    );
  }
  console.error("Unhandled API error:", error);
  return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
}

/**
 * CSRF protection for cookie-authenticated JSON endpoints: browsers always send
 * an Origin header on cross-site POSTs, so we refuse any that isn't our own site.
 */
export function assertSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return; // Non-browser clients (curl, the print bridge) - they use their own tokens.
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!host || new URL(origin).host !== host) {
    throw new ApiError(403, "Cross-site request blocked.");
  }
}

export function clientIp(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}
