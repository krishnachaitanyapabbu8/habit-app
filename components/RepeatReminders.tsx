"use client";

import { useState } from "react";
import { monthDay, weekdayShort } from "@/lib/dates";
import { daysUntil, isDue, isFinished, upcoming, whenText, type Reminder } from "@/lib/repeat";

interface NewReminder { label: string; next_date: string; every_days: number; total: number | null; auto_advance: boolean; position: number }

interface Props {
  reminders: Reminder[];
  ready: boolean;
  autoReady: boolean;
  today: string;
  onAdd: (r: Omit<NewReminder, "position">) => void;
  onUpdate: (id: string, p: Partial<Reminder>) => void;
  onDelete: (r: Reminder) => void;
  onDone: (r: Reminder) => void;
  onSnooze: (r: Reminder) => void;
}

const when = (k: string) => `${weekdayShort(k)} ${monthDay(k)}`;

/** A strip shown on every tab while something is due. */
export function RepeatBanner({ reminders, today, onDone, onSnooze }: { reminders: Reminder[]; today: string; onDone: (r: Reminder) => void; onSnooze: (r: Reminder) => void }) {
  const due = reminders.filter((r) => isDue(r, today));
  if (!due.length) return null;
  return (
    <div className="rptbanner" role="status">
      {due.map((r) => (
        <div key={r.id} className="rptdue">
          <span className="rptbell" aria-hidden="true">🔔</span>
          <div>
            <b>{r.label || "Reminder"}</b>
            <span>{whenText(r, today)}</span>
          </div>
          <button type="button" className="primary" onClick={() => onDone(r)}>Done today</button>
          <button type="button" className="mini" onClick={() => onSnooze(r)}>Tomorrow</button>
        </div>
      ))}
    </div>
  );
}

export default function RepeatReminders({ reminders, ready, autoReady, today, onAdd, onUpdate, onDelete, onDone, onSnooze }: Props) {
  const [label, setLabel] = useState("");
  const [next, setNext] = useState(today);
  const [every, setEvery] = useState("15");
  const [total, setTotal] = useState("");
  const [auto, setAuto] = useState(true);

  if (!ready) {
    return (
      <section className="stack">
        <h2>Repeat reminders</h2>
        <p className="hint bad">To use this, run supabase/migration-014-repeat-reminders.sql in Supabase, then reload.</p>
      </section>
    );
  }

  const everyN = Math.floor(Number(every));
  const totalN = total.trim() === "" ? null : Math.floor(Number(total));
  const valid = !!next && everyN >= 1 && (totalN === null || totalN >= 1);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!valid) return;
    onAdd({ label: label.trim() || "Reminder", next_date: next, every_days: everyN, total: totalN, auto_advance: autoReady && auto });
    setLabel("");
    setNext(today);
    setTotal("");
  }

  return (
    <section className="stack">
      <div className="head"><h2>Repeat reminders</h2><span className="hint">{reminders.length}</span></div>
      <form className="dtform rptform" onSubmit={submit}>
        <input aria-label="What to remember" placeholder="e.g. Change Toothsi aligner" maxLength={60} value={label} onChange={(e) => setLabel(e.target.value)} />
        <label><span className="sr">Next date</span>
          <input type="date" aria-label="Next date it is due" value={next} onChange={(e) => setNext(e.target.value)} />
        </label>
        <label className="rptnum"><span>Every</span>
          <input type="number" inputMode="numeric" min={1} aria-label="Repeat every this many days" value={every} onChange={(e) => setEvery(e.target.value)} />
          <span>days</span>
        </label>
        <label className="rptnum"><span>Stop after</span>
          <input type="number" inputMode="numeric" min={1} placeholder="never" aria-label="Total number of times, optional" value={total} onChange={(e) => setTotal(e.target.value)} />
          <span>times</span>
        </label>
        <label className="dtauto">
          <input type="checkbox" checked={autoReady && auto} disabled={!autoReady} onChange={(e) => setAuto(e.target.checked)} />
          <span>Move to the next date automatically (no need to tap Done)</span>
        </label>
        <button className="primary" disabled={!valid}>Add reminder</button>
      </form>
      {!autoReady && <p className="hint bad">For automatic moving and WhatsApp messages, run supabase/migration-015-auto-whatsapp.sql in Supabase, then reload.</p>}
      <p className="hint">Pick the next date it is due, and how often. For aligners: the day you change to the next set, every 15 days. With automatic moving on, each due date that passes is counted as done and the next one is scheduled for you. Tap <b>Done today</b> only if you changed it on a different day and want the next 15 days counted from then.</p>

      {reminders.length === 0 ? (
        <p className="hint">No reminders yet.</p>
      ) : (
        reminders.map((r) => <ReminderCard key={r.id} r={r} autoReady={autoReady} today={today} onUpdate={onUpdate} onDelete={onDelete} onDone={onDone} onSnooze={onSnooze} />)
      )}
    </section>
  );
}

function ReminderCard({ r, autoReady, today, onUpdate, onDelete, onDone, onSnooze }: { r: Reminder; autoReady: boolean; today: string; onUpdate: Props["onUpdate"]; onDelete: Props["onDelete"]; onDone: Props["onDone"]; onSnooze: Props["onSnooze"] }) {
  const [editing, setEditing] = useState(false);
  const [label, setLabel] = useState(r.label);
  const [next, setNext] = useState(r.next_date);
  const [every, setEvery] = useState(String(r.every_days));
  const [total, setTotal] = useState(r.total === null ? "" : String(r.total));

  const finished = isFinished(r);
  const d = daysUntil(r, today);
  const state = finished ? "fin" : d < 0 ? "late" : d === 0 ? "now" : d <= 3 ? "soon" : "ok";
  const dates = upcoming(r, 4);
  const step = r.total ? `${Math.min(r.done_count + 1, r.total)} of ${r.total}` : `#${r.done_count + 1}`;
  const pct = r.total ? Math.round((r.done_count / r.total) * 100) : null;

  const save = () => {
    const p: Partial<Reminder> = {};
    if (label.trim() && label.trim() !== r.label) p.label = label.trim();
    if (next && next !== r.next_date) p.next_date = next;
    const e = Math.floor(Number(every));
    if (e >= 1 && e !== r.every_days) p.every_days = e;
    const t = total.trim() === "" ? null : Math.floor(Number(total));
    if ((t === null || t >= 1) && t !== r.total) p.total = t;
    if (Object.keys(p).length) onUpdate(r.id, p);
  };

  return (
    <div className={`card rpt ${state}`}>
      <div className="rpthead">
        <div>
          <b>{r.label || "Reminder"}</b>
          <span>Every {r.every_days} day{r.every_days === 1 ? "" : "s"}{finished ? "" : ` · ${r.total ? `change ${step}` : `time ${step}`}`}{r.auto_advance ? " · auto" : ""}</span>
        </div>
        <span className={`rptwhen ${state}`}>{whenText(r, today)}</span>
      </div>

      {!finished && <p className="rptnext">Next: <b>{when(r.next_date)}</b></p>}
      {pct !== null && <div className="rptbar" aria-hidden="true"><i style={{ width: `${pct}%` }} /></div>}
      {dates.length > 1 && (
        <p className="rptdates" aria-label="Upcoming dates">
          {dates.map((k, i) => <span key={k} className={i === 0 ? "first" : ""}>{monthDay(k)}</span>)}
          {r.total === null || r.done_count + dates.length < r.total ? <span>…</span> : null}
        </p>
      )}
      {r.last_done && <p className="hint">Last done {when(r.last_done)}</p>}

      <div className="rptact">
        {!finished && <button type="button" className="primary" onClick={() => onDone(r)}>{r.auto_advance ? "Changed today (restart count)" : d <= 0 ? "Done today" : "Done early, today"}</button>}
        {!finished && <button type="button" className="mini" onClick={() => onSnooze(r)}>Push a day</button>}
        <button type="button" className="link" onClick={() => setEditing((v) => !v)}>{editing ? "Close" : "Edit"}</button>
        <button type="button" className="x" aria-label={`Delete ${r.label || "reminder"}`} onClick={() => onDelete(r)}>✕</button>
      </div>

      {editing && (
        <form className="dtform rptform" onSubmit={(e) => e.preventDefault()}>
          <input aria-label="Label" value={label} maxLength={60} onChange={(e) => setLabel(e.target.value)} onBlur={save} />
          <input type="date" aria-label="Next date" value={next} onChange={(e) => setNext(e.target.value)} onBlur={save} />
          <label className="rptnum"><span>Every</span>
            <input type="number" min={1} aria-label="Every how many days" value={every} onChange={(e) => setEvery(e.target.value)} onBlur={save} />
            <span>days</span>
          </label>
          <label className="rptnum"><span>Stop after</span>
            <input type="number" min={1} placeholder="never" aria-label="Total times" value={total} onChange={(e) => setTotal(e.target.value)} onBlur={save} />
            <span>times</span>
          </label>
          {autoReady && (
            <label className="dtauto">
              <input type="checkbox" checked={r.auto_advance} onChange={(e) => onUpdate(r.id, { auto_advance: e.target.checked })} />
              <span>Move to the next date automatically</span>
            </label>
          )}
        </form>
      )}
    </div>
  );
}
