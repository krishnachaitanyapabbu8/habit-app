"use client";

import { useState } from "react";
import { daysInRange, dowIndex, monthLabel, weekdayLabel, weekdayShort } from "@/lib/dates";
import type { CalendarGoal } from "@/lib/habits";
import { DragHandle, SortableList, type HandleProps } from "./Sortable";

interface Props {
  /** date -> label of a repeat reminder due that day; shown as a dot on the grid. */
  reminderDates?: Record<string, string>;
  goals: CalendarGoal[];
  strikes: Record<string, Record<string, true>>;
  ready: boolean;
  autoStrikeReady: boolean;
  today: string;
  onAdd: (g: { label: string; from_date: string; to_date: string }) => void;
  onUpdate: (id: string, patch: Partial<CalendarGoal>) => void;
  onDelete: (g: CalendarGoal) => void;
  onReorder: (next: CalendarGoal[]) => void;
  onToggleStrike: (goalId: string, date: string, on: boolean) => void;
}

interface Month { key: string; label: string; days: string[] }

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Split a run of dates into one group per calendar month, in order. */
function byMonth(days: string[]): Month[] {
  const out: Month[] = [];
  for (const k of days) {
    const key = k.slice(0, 7);
    const last = out[out.length - 1];
    if (last && last.key === key) last.days.push(k); else out.push({ key, label: monthLabel(k), days: [k] });
  }
  return out;
}

/** Pad a month's days to full weeks (Monday-first) so the grid lines up like a wall calendar. */
function toGrid(days: string[]): (string | null)[] {
  const cells: (string | null)[] = Array(dowIndex(days[0])).fill(null);
  cells.push(...days);
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export default function DayTracker({ reminderDates = {}, goals, strikes, ready, autoStrikeReady, today, onAdd, onUpdate, onDelete, onReorder, onToggleStrike }: Props) {
  const [label, setLabel] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  if (!ready) {
    return (
      <section className="stack">
        <h2>Calendar</h2>
        <p className="hint bad">To use this, run supabase/migration-012-calendar-goals.sql in Supabase, then reload.</p>
      </section>
    );
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!from || !to || from > to) return;
    onAdd({ label: label.trim(), from_date: from, to_date: to });
    setLabel("");
    setFrom("");
    setTo("");
  }

  return (
    <section className="stack">
      <div className="head"><h2>Calendar</h2><span className="hint">{goals.length} goal{goals.length === 1 ? "" : "s"}</span></div>
      <form className="dtform addgoal" onSubmit={submit}>
        <input aria-label="Goal label" placeholder="Goal, e.g. Notice period" maxLength={60} value={label} onChange={(e) => setLabel(e.target.value)} />
        <input type="date" aria-label="From date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <input type="date" aria-label="To date" value={to} onChange={(e) => setTo(e.target.value)} />
        <button className="primary" disabled={!from || !to || from > to}>Add goal</button>
      </form>
      {from && to && from > to && <p className="hint bad">The to date is before the from date.</p>}

      {goals.length === 0 ? (
        <p className="hint">Add a goal above — a label and a from/to date — to start striking off days.</p>
      ) : (
        <SortableList
          items={goals}
          onReorder={onReorder}
          render={(goal, handle) => (
            <GoalCard
              goal={goal}
              reminderDates={reminderDates}
              strikes={strikes[goal.id] ?? {}}
              today={today}
              autoStrikeReady={autoStrikeReady}
              handle={handle}
              onUpdate={onUpdate}
              onDelete={onDelete}
              onToggleStrike={onToggleStrike}
            />
          )}
        />
      )}
    </section>
  );
}

function GoalCard({
  goal, reminderDates, strikes, today, autoStrikeReady, handle, onUpdate, onDelete, onToggleStrike,
}: {
  reminderDates: Record<string, string>;
  goal: CalendarGoal;
  strikes: Record<string, true>;
  today: string;
  autoStrikeReady: boolean;
  handle: HandleProps;
  onUpdate: (id: string, patch: Partial<CalendarGoal>) => void;
  onDelete: (g: CalendarGoal) => void;
  onToggleStrike: (goalId: string, date: string, on: boolean) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [label, setLabel] = useState(goal.label);
  const [from, setFrom] = useState(goal.from_date);
  const [to, setTo] = useState(goal.to_date);

  const days = daysInRange(goal.from_date, goal.to_date);
  const months = byMonth(days);
  const struck = days.filter((k) => strikes[k]).length;
  const pct = days.length ? Math.round((struck / days.length) * 100) : 0;
  const left = Math.max(0, days.length - struck);

  const saveEdits = () => {
    const patch: Partial<CalendarGoal> = {};
    if (label.trim() !== goal.label) patch.label = label.trim();
    if (from && to && from <= to && (from !== goal.from_date || to !== goal.to_date)) {
      patch.from_date = from;
      patch.to_date = to;
    }
    if (Object.keys(patch).length) onUpdate(goal.id, patch);
  };

  return (
    <div className="card dtgoal">
      <div className="dtgoalbar">
        <DragHandle h={handle} label={`Reorder ${goal.label || "goal"}`} />
        <button className="link" onClick={() => setEditing((v) => !v)}>{editing ? "Done" : "Edit"}</button>
        <button className="x" aria-label={`Delete ${goal.label || "this goal"}`} onClick={() => onDelete(goal)}>✕</button>
      </div>

      <section className="dthero" aria-live="polite">
        <span className="dthnum">{left > 0 ? left : "✓"}</span>
        <div className="dhtxt">
          <b>{goal.label || "Goal"}</b>
          <span>{left > 0 ? `${left} day${left === 1 ? "" : "s"} to go` : "All done"} · {struck} of {days.length} struck off ({pct}%){goal.auto_strike ? " · auto-striking" : ""}</span>
        </div>
        <div className="dhbar"><i style={{ width: `${pct}%` }} /></div>
      </section>

      {editing && (
        <form className="dtform" onSubmit={(e) => e.preventDefault()}>
          <label><span className="sr">Label</span>
            <input value={label} maxLength={60} onChange={(e) => setLabel(e.target.value)} onBlur={saveEdits} />
          </label>
          <label><span className="sr">From</span>
            <input type="date" aria-label="From date" value={from} onChange={(e) => setFrom(e.target.value)} onBlur={saveEdits} />
          </label>
          <label><span className="sr">To</span>
            <input type="date" aria-label="To date" value={to} onChange={(e) => setTo(e.target.value)} onBlur={saveEdits} />
          </label>
        </form>
      )}
      {editing && from && to && from > to && <p className="hint bad">The to date is before the from date, so it was not saved.</p>}
      {editing && (autoStrikeReady ? (
        <label className="dtauto">
          <input type="checkbox" checked={goal.auto_strike} onChange={(e) => onUpdate(goal.id, { auto_strike: e.target.checked })} />
          <span>Automatically strike off days once they&apos;re over</span>
        </label>
      ) : (
        <p className="hint bad">To turn on auto-strike, run supabase/migration-013-auto-strike.sql in Supabase, then reload.</p>
      ))}

      <div className="dtgrid">
        {months.map((m, i) => {
          const monthStruck = m.days.filter((k) => strikes[k]).length;
          return (
            <div key={m.key} className={`dtmonth t${i % 4}`}>
              <div className="dthead"><b>{m.label}</b><span>{monthStruck}/{m.days.length}</span></div>
              <div className="dtwk" aria-hidden="true">{WEEKDAYS.map((w) => <span key={w}>{w}</span>)}</div>
              <div className="dtdays">
                {toGrid(m.days).map((k, j) => {
                  if (!k) return <span key={j} className="dtcell pad" aria-hidden="true" />;
                  const on = !!strikes[k];
                  const isToday = k === today;
                  const auto = goal.auto_strike && k < today; // managed by the auto-strike sweep, not tappable
                  return (
                    <button
                      key={k}
                      type="button"
                      disabled={auto}
                      className={`dtcell${reminderDates[k] ? " rem" : ""}${on ? " on" : ""}${isToday ? " now" : ""}${auto ? " auto" : ""}`}
                      aria-pressed={on}
                      aria-label={`${weekdayLabel(k)}, ${k}${on ? ", struck off" : ""}${isToday ? ", today" : ""}${auto ? ", managed automatically" : ""}${reminderDates[k] ? `, reminder: ${reminderDates[k]}` : ""}`}
                      title={reminderDates[k] ? `Reminder: ${reminderDates[k]}` : auto ? "Struck off automatically" : weekdayShort(k)}
                      onClick={() => onToggleStrike(goal.id, k, !on)}
                    >
                      {Number(k.slice(8))}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
