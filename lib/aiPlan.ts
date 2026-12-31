import { sb } from "./supabase";
import { sanitizeAiPlan, type AiPlan } from "./atomic";

/** Asks the server to write a personal plan with Claude. Throws an Error whose message is safe to show. */
export async function requestAiPlan(input: { title: string; notes: string; target_date: string | null; today: string }): Promise<AiPlan> {
  const { data } = await sb().auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Please sign in again.");
  let res: Response;
  try {
    res = await fetch("/api/plan", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify(input) });
  } catch {
    throw new Error("Could not reach the server. Check your connection and try again.");
  }
  const body = (await res.json().catch(() => null)) as { plan?: unknown; error?: string } | null;
  if (!res.ok) throw new Error(body?.error || "Something went wrong. Please try again.");
  const plan = sanitizeAiPlan(body?.plan);
  if (!plan) throw new Error("The plan could not be read. Please try again.");
  return plan;
}
