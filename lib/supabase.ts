import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Both values are public by design (access is enforced by row-level security). Env vars override them.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://rrsqhfbkxmwkxwopfaos.supabase.co";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "sb_publishable_MrMD8fVmsfQSddgkGe0YjQ_TzP6Bqka";

let client: SupabaseClient | null = null;

export function sb(): SupabaseClient {
  if (!client) {
    const url = SUPABASE_URL;
    const key = SUPABASE_KEY;
    if (!url || !key) throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY");
    client = createClient(url, key);
  }
  return client;
}
