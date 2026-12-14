"use client";

import { useEffect, useState } from "react";
import { diff } from "@/lib/dates";
import type { Settings } from "@/lib/habits";
import { canNotify, enableNotifications, loadPrefs, notify, savePrefs, type ReminderPrefs } from "@/lib/reminders";

interface Props {
  settings: Settings;
  onUpdate: (p: Partial<Settings>) => void;
  onExport: () => void;
  onPrefs: (p: ReminderPrefs) => void;
  extrasReady: boolean;
}

export default function SettingsView({ settings, onUpdate, onExport, onPrefs, extrasReady }: Props) {
  const [start, setStart] = useState(settings.challenge_start);
  const [wedding, setWedding] = useState(settings.wedding_date);
  const [err, setErr] = useState<string | null>(null);
  const [prefs, setPrefs] = useState<ReminderPrefs>({ on: false, time: "20:00", lastSent: "" });
  const [note, setNote] = useState<string | null>(null);
  const [vision, setVision] = useState(settings.vision);
  const [identity, setIdentity] = useState(settings.identity);
  const [goals, setGoals] = useState<string[]>([0, 1, 2].map((i) => settings.goals[i] ?? ""));

  useEffect(() => { setPrefs(loadPrefs()); }, []);

  function commit(next: { challenge_start: string; wedding_date: string }) {
    if (!next.challenge_start || !next.wedding_date) return;
    if (diff(next.challenge_start, next.wedding_date) < 1) { setErr("The wedding date must be after the challenge start."); return; }
    setErr(null);
    if (next.challenge_start !== settings.challenge_start || next.wedding_date !== settings.wedding_date) onUpdate(next);
  }

  function changePrefs(p: ReminderPrefs) {
    setPrefs(p);
    savePrefs(p);
    onPrefs(p);
  }

  async function toggleReminders(on: boolean) {
    setNote(null);
    if (!on) return changePrefs({ ...prefs, on: false });
    if (!(await enableNotifications())) {
      setNote(canNotify() ? "Notifications are blocked. Allow them for this site in your browser settings." : "This browser does not support notifications.");
      return;
    }
    changePrefs({ ...prefs, on: true });
  }

  const saveGoals = () => {
    const clean = goals.map((g) => g.trim());
    while (clean.length && !clean[clean.length - 1]) clean.pop();
    if (JSON.stringify(clean) !== JSON.stringify(settings.goals)) onUpdate({ goals: clean });
  };

  return (
    <section className="stack">
      <h2>Vision and goals</h2>
      <div className="card form">
        {!extrasReady && <p className="hint bad">To save these, run supabase/migration-003-vision-cues.sql in Supabase, then reload.</p>}
        <label htmlFor="ident">Identity: “I am someone who…”</label>
        <input id="ident" maxLength={120} disabled={!extrasReady} placeholder="trains daily and sleeps on time" value={identity} onChange={(e) => setIdentity(e.target.value)} onBlur={() => identity.trim() !== settings.identity && onUpdate({ identity: identity.trim() })} />
        <label htmlFor="vis">Vision: who are you on the wedding day?</label>
        <textarea id="vis" rows={3} maxLength={400} disabled={!extrasReady} placeholder="Fit, calm and confident, walking in with energy to spare." value={vision} onChange={(e) => setVision(e.target.value)} onBlur={() => vision.trim() !== settings.vision && onUpdate({ vision: vision.trim() })} />
        <span className="lbl">2–3 goals for the challenge (outcomes, not habits)</span>
        {goals.map((g, i) => (
          <input key={i} aria-label={`Goal ${i + 1}`} maxLength={100} disabled={!extrasReady} placeholder={["Reach my target weight", "Train 5 days a week", "Be asleep by 10:30 pm"][i]} value={g} onChange={(e) => setGoals(goals.map((x, j) => (j === i ? e.target.value : x)))} onBlur={saveGoals} />
        ))}
      </div>

      <h2>Challenge</h2>
      <div className="card form">
        <label htmlFor="cs">Challenge start</label>
        <input id="cs" type="date" value={start} onChange={(e) => { setStart(e.target.value); commit({ challenge_start: e.target.value, wedding_date: wedding }); }} />
        <label htmlFor="wd">Wedding date</label>
        <input id="wd" type="date" value={wedding} onChange={(e) => { setWedding(e.target.value); commit({ challenge_start: start, wedding_date: e.target.value }); }} />
        {err && <p className="hint bad" role="alert">{err}</p>}
      </div>

      <h2>Daily reminder</h2>
      <div className="card form">
        <label className="check">
          <input type="checkbox" checked={prefs.on} onChange={(e) => toggleReminders(e.target.checked)} />
          Remind me if habits are unfinished
        </label>
        <label htmlFor="rt">Reminder time</label>
        <input id="rt" type="time" value={prefs.time} disabled={!prefs.on} onChange={(e) => changePrefs({ ...prefs, time: e.target.value || "20:00" })} />
        <button type="button" className="mini" onClick={() => notify("Daily habits", "Reminders are working.")} disabled={!prefs.on}>Send a test reminder</button>
        {note && <p className="hint bad" role="alert">{note}</p>}
        <p className="hint">Reminders fire while the app is open in a browser tab or installed on your phone. They are stored on this device only.</p>
      </div>

      <h2>Your data</h2>
      <div className="card form">
        <button type="button" className="mini" onClick={onExport}>Download history (CSV)</button>
        <p className="hint">Includes every habit log, mood and note. Tip: use your browser’s “Add to Home Screen” or “Install app” to use this like an app.</p>
      </div>
    </section>
  );
}
