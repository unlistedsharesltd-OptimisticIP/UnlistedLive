import { createBrowserClient } from "@supabase/ssr";

/** Browser Supabase client carrying the signed-in admin's session (used for file uploads). */
export const getBrowserClient = () =>
  createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
