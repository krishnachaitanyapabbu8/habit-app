"use client";

import { useState } from "react";
import { daysInRange, dowIndex, monthLabel, weekdayLabel, weekdayShort } from "@/lib/dates";
import type { Settings } from "@/lib/habits";

interface Props {
  settings: Settings;
  ready: boolean;
  strikes: Record<string, true>;
  today: string;
  onUpdateSettings: (patch: Partial<Settings>) => void;
  onToggleStrike: (date: string, on: boolean) => void;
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

export default function DayTracker({ settings, ready, strikes, today, onUpdateSettings, onToggleStrike }: Props) {
  const [from, setFrom] = useState(settings.calendar_from ?? "");
  const [to, setTo] = useState(settings.calendar_to ?? "");
  const [label, setLabel] = useState(settings.calendar_label ?? "");
  const [open, setOpen] = useState(false);

  if (!ready) {
    return (
      <section className="stack">
        <h2>Calendar</h2>
        <p className="hint bad">To use this, run supabase/migration-011-day-tracker.sql in Supabase, then reload.</p>
      </section>
    );
  }

  const saveRange = () => {
    if (from && to && from > to) return; // ignore a backwards range; the inputs still show what was typed
    if (from === (settings.calendar_from ?? "") && to === (settings.calendar_to ?? "")) return;
    onUpdateSettings({ calendar_from: from || null, calendar_to: to || null });
  };
  const saveLabel = () => {
    const v = label.trim();
    if (v !== (settings.calendar_label ?? "")) onUpdateSettings({ calendar_label: v || null });
  };

  const days = settings.calendar_from && settings.calendar_to ? daysInRange(settings.calendar_from, settings.calendar_to) : [];
  const months = byMonth(days);
  const struck = days.filter((k) => strikes[k]).length;
  const pct = days.length ? Math.round((struck / days.length) * 100) : 0;
  const left = settings.calendar_to ? Math.max(0, days.length - struck) : 0;

  return (
    <section className="stack">
      {days.length > 0 && (
        <section className="dthero" aria-live="polite">
          <span className="dthnum">{pct}%</span>
          <div className="dhtxt">
            <b>{settings.calendar_label || "Calendar"}</b>
            <span>{struck} of {days.length} days struck off{left ? ` · ${left} to go` : " · all done"}</span>
          </div>
          <div className="dhbar"><i style={{ width: `${pct}%` }} /></div>
        </section>
      )}

      <details className="dtsetup" open={open || days.length === 0} onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}>
        <summary>{days.length === 0 ? "Set up your calendar" : "Edit range"}</summary>
        <form className="dtform" onSubmit={(e) => e.preventDefault()}>
          <label><span className="sr">Label</span>
            <input placeholder="Label, e.g. Notice period" maxLength={60} value={label} onChange={(e) => setLabel(e.target.value)} onBlur={saveLabel} />
          </label>
          <label><span className="sr">From</span>
            <input type="date" aria-label="From date" value={from} onChange={(e) => setFrom(e.target.value)} onBlur={saveRange} />
          </label>
          <label><span className="sr">To</span>
            <input type="date" aria-label="To date" value={to} onChange={(e) => setTo(e.target.value)} onBlur={saveRange} />
          </label>
        </form>
        {from && to && from > to && <p className="hint bad">The to date is before the from date, so it was not saved.</p>}
        <p className="hint">Tap a day below to strike it off as it passes. Changes save automatically.</p>
      </details>

      {days.length === 0 ? (
        <p className="hint">Pick a from and to date above to lay out the days.</p>
      ) : (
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
                    return (
                      <button
                        key={k}
                        type="button"
                        className={`dtcell${on ? " on" : ""}${isToday ? " now" : ""}`}
                        aria-pressed={on}
                        aria-label={`${weekdayLabel(k)}, ${k}${on ? ", struck off" : ""}${isToday ? ", today" : ""}`}
                        title={weekdayShort(k)}
                        onClick={() => onToggleStrike(k, !on)}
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
      )}
    </section>
  );
}
