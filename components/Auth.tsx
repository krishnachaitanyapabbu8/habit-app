"use client";

import { useState } from "react";
import { sb } from "@/lib/supabase";
import Logo from "./Logo";

export default function Auth() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function forgot() {
    if (!email) { setMsg("Enter your email above first, then tap Forgot password."); return; }
    setBusy(true);
    setMsg(null);
    try {
      const { error } = await sb().auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
      if (error) throw error;
      setMsg("If that email has an account, a reset link is on its way. Open it on this device.");
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      if (mode === "in") {
        const { error } = await sb().auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else {
        const { data, error } = await sb().auth.signUp({ email, password });
        if (error) throw error;
        if (!data.session) setMsg("Check your email to confirm the account, then sign in.");
      }
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="app auth">
      <div className="brand brandlg"><Logo size={56} /><h1>Daily Arc</h1><p className="hint">Small steps, every day, all the way to the big day.</p></div>
      <form className="card form" onSubmit={submit}>
        <label htmlFor="email">Email</label>
        <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <label htmlFor="password">Password</label>
        <input id="password" type="password" autoComplete={mode === "in" ? "current-password" : "new-password"} minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} />
        <button className="primary" disabled={busy}>{mode === "in" ? "Sign in" : "Create account"}</button>
        {msg && <p className="hint" role="status">{msg}</p>}
        {mode === "in" && (
          <button type="button" className="link" disabled={busy} onClick={forgot}>Forgot password?</button>
        )}
        <button type="button" className="link" onClick={() => { setMode(mode === "in" ? "up" : "in"); setMsg(null); }}>
          {mode === "in" ? "First time? Create an account" : "Have an account? Sign in"}
        </button>
      </form>
    </main>
  );
}
