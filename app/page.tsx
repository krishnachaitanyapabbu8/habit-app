"use client";

import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { sb } from "@/lib/supabase";
import Auth from "@/components/Auth";
import Tracker from "@/components/Tracker";

export default function Page() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [setupError, setSetupError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const client = sb();
      client.auth.getSession().then(({ data }) => setSession(data.session)).catch(() => setSession(null));
      const { data: sub } = client.auth.onAuthStateChange((_e, s) => setSession(s));
      return () => sub.subscription.unsubscribe();
    } catch (e) {
      setSetupError(e instanceof Error ? e.message : "Setup error");
    }
  }, []);

  if (setupError) {
    return (
      <main className="app">
        <div className="err" role="alert">
          <span>{setupError}. Add both values in Vercel under Settings, Environment Variables, then redeploy.</span>
        </div>
      </main>
    );
  }
  if (session === undefined) return <main className="app"><p className="hint">Loading…</p></main>;
  if (!session) return <Auth />;
  return <Tracker key={session.user.id} onSignOut={() => sb().auth.signOut()} />;
}
