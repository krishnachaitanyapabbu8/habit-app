import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

export function sb(): SupabaseClient {
  if (!client) {
    // Both values are public by design (access is enforced by row-level security). Env vars override them.
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://rrsqhfbkxmwkxwopfaos.supabase.co";
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "sb_publishable_MrMD8fVmsfQSddgkGe0YjQ_TzP6Bqka";
    if (!url || !key) throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY");
    client = createClient(url, key);
  }
  return client;
}
