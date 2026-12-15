"use client";

import { useState } from "react";
import { completeSetup } from "@/lib/data";
import { addDays, todayKey } from "@/lib/dates";

/** First-run screen for a new account: what the countdown is for, its date, and a starting habit list. */
export default function Onboarding({ onDone }: { onDone: () => void }) {
  const [name, setName] = useState("");
  const [label, setLabel] = useState("");
  const [date, setDate] = useState("");
  const [start, setStart] = useState(todayKey());
  const [starter, setStarter] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (date && date <= start) { setErr("The goal date must be after your start date."); return; }
    setBusy(true);
    setErr(null);
    try {
      await completeSetup({
        challenge_start: start,
        wedding_date: date || addDays(start, 83),
        goal_label: label.trim() || (date ? "your goal" : "12 weeks"),
        starter,
        name: name.trim(),
      });
      onDone();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Something went wrong");
      setBusy(false);
    }
  }

  return (
    <form className="card form" onSubmit={submit}>
      <h2>Welcome to Daily Arc</h2>
      <p className="hint">Two quick questions and you can start. You can change everything later in Settings.</p>
      <label htmlFor="ob-name">Your name</label>
      <input id="ob-name" maxLength={60} autoComplete="given-name" placeholder="So we know who you are" value={name} onChange={(e) => setName(e.target.value)} />
      <label htmlFor="ob-label">What are you working towards? (optional)</label>
      <input id="ob-label" maxLength={40} placeholder="Wedding, exam, trip, marathon…" value={label} onChange={(e) => setLabel(e.target.value)} />
      <label htmlFor="ob-date">Target date (optional, leave empty for a 12-week challenge)</label>
      <input id="ob-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      <label htmlFor="ob-start">Start date</label>
      <input id="ob-start" type="date" required value={start} onChange={(e) => setStart(e.target.value)} />
      <label className="check">
        <input type="checkbox" checked={starter} onChange={(e) => setStarter(e.target.checked)} />
        Start me with a few common habits (you can edit them)
      </label>
      {err && <p className="hint bad" role="alert">{err}</p>}
      <button className="primary" disabled={busy || !start}>{busy ? "Setting up…" : "Start"}</button>
    </form>
  );
}
