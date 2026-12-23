"use client";

import { createBrowserClient } from "@supabase/ssr";

/** Supabase client for client components (login form, realtime subscriptions). Uses the public anon key only. */
export function createSupabaseBrowserClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
