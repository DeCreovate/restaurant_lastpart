import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

/**
 * Runs before every matching request (Next.js 16 calls this "proxy", formerly "middleware").
 * 1. Refreshes the Supabase login session cookie.
 * 2. Sends signed-out visitors away from staff areas.
 * This is only a first, optimistic check. Real role checks happen on the server
 * in each layout (requireStaffPage) and each API route (requireStaff).
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookiesToSet) => {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    }
  );

  const { data } = await supabase.auth.getUser();

  if (!data.user) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(loginUrl);
  }
  return response;
}

// Staff areas only. The public website and webhooks never run through here.
export const config = {
  // /print is NOT listed: its pages check for a staff login OR a customer's private tracking code themselves.
  matcher: ["/admin/:path*", "/pos/:path*", "/kds/:path*"],
};
