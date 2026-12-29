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
    // In the browser, go through this site's own /sb proxy (see next.config.mjs) so networks that block
    // supabase.co still work. Keep the original storage key so existing sign-ins survive the switch.
    const ref = new URL(url).hostname.split(".")[0];
    const viaProxy = typeof window !== "undefined" && window.location.protocol.startsWith("http");
    client = createClient(viaProxy ? `${window.location.origin}/sb` : url, key, { auth: { storageKey: `sb-${ref}-auth-token` } });
  }
  return client;
}
