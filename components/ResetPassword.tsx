"use client";

import { useState } from "react";
import { sb } from "@/lib/supabase";
import Logo from "./Logo";

/** Shown after someone opens a password-reset email link. */
export default function ResetPassword({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const { error } = await sb().auth.updateUser({ password });
    setBusy(false);
    if (error) setMsg(error.message);
    else onDone();
  }

  return (
    <main className="app auth">
      <div className="brand brandlg"><Logo size={56} /><h1>Daily Arc</h1></div>
      <form className="card form" onSubmit={submit}>
        <h2>Choose a new password</h2>
        <label htmlFor="np">New password (8 or more characters)</label>
        <input id="np" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} />
        <button className="primary" disabled={busy}>Save password</button>
        {msg && <p className="hint bad" role="alert">{msg}</p>}
      </form>
    </main>
  );
}
