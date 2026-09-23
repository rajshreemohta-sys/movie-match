import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

// Browser client: anon key only, used for read-only Realtime subscriptions
// and state polling. All writes go through server API routes.
export const supabaseBrowser = createClient(url, anonKey, {
  auth: { persistSession: false },
});
