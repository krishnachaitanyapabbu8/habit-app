"use client";

import { useEffect, useState } from "react";
import { addDays, diff, longLabel, todayKey } from "@/lib/dates";
import type { Settings } from "@/lib/habits";
import type { WhatsApp } from "@/lib/data";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/supabase";
import { canNotify, enableNotifications, loadPrefs, notify, savePrefs, type ReminderPrefs } from "@/lib/reminders";

interface Props {
  settings: Settings;
  onUpdate: (p: Partial<Settings>) => void;
  onExport: () => void;
  onPrefs: (p: ReminderPrefs) => void;
  extrasReady: boolean;
  syncReady: boolean;
  labelReady: boolean;
  freshReady: boolean;
  autoReady: boolean;
  whatsapp: WhatsApp | null;
  onSaveWhatsApp: (w: WhatsApp) => void;
  onTestWhatsApp: () => void;
  onResetAll: (start: string) => void;
  name: string | null;
  profileReady: boolean;
  onUpdateName: (name: string) => void;
  onGenerateToken: () => void;
  onAddFitness: () => void;
}

export default function SettingsView({ settings, onUpdate, onExport, onPrefs, extrasReady, labelReady, freshReady, autoReady, whatsapp, onSaveWhatsApp, onTestWhatsApp, onResetAll, name, profileReady, onUpdateName, syncReady, onGenerateToken, onAddFitness }: Props) {
  const [start, setStart] = useState(settings.challenge_start);
  const [resetStart, setResetStart] = useState(addDays(todayKey(), 1)); // the day after today by default
  const [wedding, setWedding] = useState(settings.wedding_date);
  const [err, setErr] = useState<string | null>(null);
  const [prefs, setPrefs] = useState<ReminderPrefs>({ on: false, time: "20:00", lastSent: "" });
  const [note, setNote] = useState<string | null>(null);
  const [vision, setVision] = useState(settings.vision);
  const [nm, setNm] = useState(name ?? "");
  const [identity, setIdentity] = useState(settings.identity);
  const [label, setLabel] = useState(settings.goal_label ?? "");
  const [waPhone, setWaPhone] = useState(whatsapp?.phone ?? "");
  const [waKey, setWaKey] = useState(whatsapp?.apikey ?? "");
  const [waOn, setWaOn] = useState(whatsapp?.on ?? false);
  const waDigits = waPhone.replace(/[^\d+]/g, "");
  const waValid = /^\+?\d{8,15}$/.test(waDigits) && waKey.trim().length >= 3;
  const waSaved = !!whatsapp && whatsapp.phone === waDigits && whatsapp.apikey === waKey.trim() && whatsapp.on === waOn;
  const [goals, setGoals] = useState<string[]>([0, 1, 2].map((i) => settings.goals[i] ?? ""));

  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => { setPrefs(loadPrefs()); }, []);

  async function copy(label: string, text: string) {
    try { await navigator.clipboard.writeText(text); setCopied(label); setTimeout(() => setCopied(null), 1500); } catch { setCopied("failed"); }
  }

  const token = settings.sync_token;
  const endpoint = `${SUPABASE_URL}/rest/v1/rpc/sync_health`;
  const body = `{"p_token":"${token ?? "YOUR-TOKEN"}","p_date":"DATE","p_metrics":{"steps":STEPS,"active_kcal":CALORIES}}`;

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
      <h2>Profile</h2>
      <div className="card form">
        {!profileReady && <p className="hint bad">To save your name, run supabase/migration-006-profiles.sql in Supabase, then reload.</p>}
        <label htmlFor="nm">Your name</label>
        <input id="nm" maxLength={60} disabled={!profileReady} autoComplete="given-name" value={nm} onChange={(e) => setNm(e.target.value)} onBlur={() => nm.trim() !== (name ?? "") && onUpdateName(nm.trim())} />
      </div>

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

      <h2>Apple Health sync</h2>
      <div className="card form">
        {!syncReady ? (
          <p className="hint bad">To turn this on, run supabase/migration-004-health-sync.sql in Supabase, then reload.</p>
        ) : (
          <>
            <p className="hint">An iPhone Shortcut reads Steps, Active calories and more from Apple Health each evening and sends them here. No extra app needed.</p>
            <button type="button" className="mini" onClick={onAddFitness}>Add fitness habits (steps, calories, sleep…)</button>
            {!token ? (
              <button type="button" className="primary" onClick={onGenerateToken}>Generate my sync token</button>
            ) : (
              <>
                <span className="lbl">Your secret token (anyone with it can write your health numbers; keep it private)</span>
                <code className="snip">{token}</code>
                <div className="btnrow">
                  <button type="button" className="mini" onClick={() => copy("token", token)}>{copied === "token" ? "Copied" : "Copy token"}</button>
                  <button type="button" className="mini" onClick={() => copy("url", endpoint)}>{copied === "url" ? "Copied" : "Copy URL"}</button>
                  <button type="button" className="mini" onClick={() => copy("key", SUPABASE_KEY)}>{copied === "key" ? "Copied" : "Copy API key"}</button>
                  <button type="button" className="mini" onClick={() => copy("body", body)}>{copied === "body" ? "Copied" : "Copy body template"}</button>
                </div>
                <details className="doneBox">
                  <summary>Shortcut setup steps</summary>
                  <ol className="steps">
                    <li>Open <b>Shortcuts</b> on your iPhone, go to <b>Automation → New → Time of Day</b>, pick about 9:00 PM, Daily, and choose <b>Run Immediately</b>.</li>
                    <li>Add <b>Find Health Samples</b>: Type <i>Steps</i>, Start Date is <i>today</i>. Then add <b>Calculate Statistics → Sum</b>. Name the result <i>Steps</i>.</li>
                    <li>Repeat for <i>Active Energy</i> (name it <i>Calories</i>). Add more for sleep, workouts or weight if you linked those habits.</li>
                    <li>Add <b>Format Date</b> on Current Date with custom format <code>yyyy-MM-dd</code>.</li>
                    <li>Add a <b>Text</b> action with the body template, replacing DATE, STEPS and CALORIES with the matching variables.</li>
                    <li>Add <b>Get Contents of URL</b> with the URL above, Method <b>POST</b>, Request Body <b>File</b> set to the Text. Headers: <code>apikey</code> = your API key, <code>Content-Type</code> = <code>application/json</code>.</li>
                    <li>Run the Shortcut once by hand. A reply of <code>2</code> (or the number of linked habits) means it worked, and the numbers appear on your habits.</li>
                  </ol>
                </details>
                <button type="button" className="link" onClick={() => { if (window.confirm("Generate a new token? The old one stops working, so update your Shortcut.")) onGenerateToken(); }}>Regenerate token</button>
              </>
            )}
          </>
        )}
      </div>

      <h2>Challenge</h2>
      <div className="card form">
        <label htmlFor="cs">Challenge start</label>
        <input id="cs" type="date" value={start} onChange={(e) => { setStart(e.target.value); commit({ challenge_start: e.target.value, wedding_date: wedding }); }} />
        <label htmlFor="gl">What are you counting down to?</label>
        <input id="gl" maxLength={40} disabled={!labelReady} placeholder="Wedding" value={label} onChange={(e) => setLabel(e.target.value)} onBlur={() => label.trim() !== (settings.goal_label ?? "") && onUpdate({ goal_label: label.trim() || null })} />
        {!labelReady && <p className="hint bad">To rename this, run supabase/migration-005-goal-label.sql in Supabase, then reload.</p>}
        <label htmlFor="wd">Goal date</label>
        <input id="wd" type="date" value={wedding} onChange={(e) => { setWedding(e.target.value); commit({ challenge_start: start, wedding_date: e.target.value }); }} />
        {err && <p className="hint bad" role="alert">{err}</p>}
      </div>

      <h2>Fresh start</h2>
      <div className="card form">
        <p className="hint">
          {settings.streak_from
            ? `Streaks are counting from ${longLabel(settings.streak_from)}${settings.streak_from > todayKey() ? " (tomorrow)" : ""}.`
            : "Streaks count your whole history."}
          {" "}Your logs, notes and scores stay exactly as they are; only the streak counters (current and best) start again.
        </p>
        <button
          type="button"
          className="mini"
          disabled={!freshReady}
          onClick={() => {
            const from = addDays(todayKey(), 1);
            if (window.confirm(`Reset every streak and start fresh from tomorrow (${longLabel(from)})? Your logs are kept.`)) onUpdate({ streak_from: from });
          }}
        >
          Reset streaks, start tomorrow
        </button>
        {settings.streak_from && (
          <button type="button" className="link" onClick={() => onUpdate({ streak_from: null })}>Undo: count all history again</button>
        )}
        {!freshReady && <p className="hint bad">To use this, run supabase/migration-009-fresh-start.sql in Supabase, then reload.</p>}
      </div>

      <h2>Daily reminder</h2>
      <div className="card form">
        <label className="check">
          <input type="checkbox" checked={prefs.on} onChange={(e) => toggleReminders(e.target.checked)} />
          Remind me if habits are unfinished
        </label>
        <label htmlFor="rt">Reminder time</label>
        <input id="rt" type="time" value={prefs.time} disabled={!prefs.on} onChange={(e) => changePrefs({ ...prefs, time: e.target.value || "20:00" })} />
        <button type="button" className="mini" onClick={() => notify("Daily Arc", "Reminders are working.")} disabled={!prefs.on}>Send a test reminder</button>
        {note && <p className="hint bad" role="alert">{note}</p>}
        <p className="hint">Reminders fire while the app is open in a browser tab or installed on your phone. They are stored on this device only.</p>
      </div>

      <h2>WhatsApp reminders</h2>
      <div className="card form">
        <p className="hint">
          Get your repeat reminders (like the aligner change) as a WhatsApp message at 9:00 am India time, even when the
          app is closed. It uses CallMeBot, a free personal-use service: follow its{" "}
          <a href="https://www.callmebot.com/blog/free-api-whatsapp-messages/" target="_blank" rel="noopener noreferrer">one-time setup</a>{" "}
          on your phone to get an API key, then paste it here.
        </p>
        <label htmlFor="wap">WhatsApp number, with country code</label>
        <input id="wap" type="tel" inputMode="tel" autoComplete="tel" placeholder="+91 98765 43210" disabled={!autoReady} value={waPhone} onChange={(e) => setWaPhone(e.target.value)} />
        <label htmlFor="wak">CallMeBot API key</label>
        <input id="wak" type="password" autoComplete="off" placeholder="e.g. 1234567" disabled={!autoReady} value={waKey} onChange={(e) => setWaKey(e.target.value)} />
        <label className="check">
          <input type="checkbox" checked={waOn} disabled={!autoReady} onChange={(e) => setWaOn(e.target.checked)} />
          Send me WhatsApp reminders
        </label>
        <button type="button" className="mini" disabled={!autoReady || !waValid || waSaved} onClick={() => onSaveWhatsApp({ phone: waDigits, apikey: waKey.trim(), on: waOn })}>
          {waSaved ? "Saved" : "Save"}
        </button>
        <button type="button" className="mini" disabled={!autoReady || !waSaved || !whatsapp?.phone} onClick={onTestWhatsApp}>Send a test message</button>
        {!autoReady && <p className="hint bad">To turn this on, run supabase/migration-015-auto-whatsapp.sql in Supabase, then reload.</p>}
        <p className="hint">Privacy: your number, the key and the reminder names are sent to CallMeBot to deliver the message, and they are stored in your Supabase database, where the app owner can see them.</p>
      </div>

      <h2>Start over</h2>
      <div className="card form">
        <p className="hint">
          Wipes all your ticks, numbers, rest days, moods and notes, then restarts the challenge, scores, streaks and
          growing goals from the date below. Nothing before that date counts. Your habits, tasks, goals, goal date and
          vision stay. This cannot be undone, so download your history first.
        </p>
        <label htmlFor="rs">Start date</label>
        <input id="rs" type="date" min={todayKey()} value={resetStart} onChange={(e) => setResetStart(e.target.value)} />
        <button type="button" className="mini" onClick={onExport}>Download history (CSV) first</button>
        <button
          type="button"
          className="mini danger"
          disabled={!resetStart || resetStart < todayKey()}
          onClick={() => {
            const label = resetStart === todayKey() ? "today" : longLabel(resetStart);
            if (!window.confirm(`Delete ALL logged history and start everything fresh from ${label}? This cannot be undone.`)) return;
            if (window.prompt("Type RESET to confirm") !== "RESET") return;
            onResetAll(resetStart);
          }}
        >
          {resetStart && resetStart > todayKey() ? `Reset everything, start ${longLabel(resetStart)}` : "Reset everything, start today"}
        </button>
      </div>

      <h2>Your data</h2>
      <div className="card form">
        <button type="button" className="mini" onClick={onExport}>Download history (CSV)</button>
        <p className="hint">Includes every habit log, mood and note. Tip: use your browser’s “Add to Home Screen” or “Install app” to use this like an app.</p>
      </div>
    </section>
  );
}
