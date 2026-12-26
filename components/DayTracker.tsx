"use client";

import { useState } from "react";
import { daysInRange, monthLabel, weekdayLabel } from "@/lib/dates";
import type { Settings } from "@/lib/habits";

interface Props {
  settings: Settings;
  ready: boolean;
  strikes: Record<string, true>;
  onUpdateSettings: (patch: Partial<Settings>) => void;
  onToggleStrike: (date: string, on: boolean) => void;
}

interface Month { key: string; label: string; days: string[] }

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

export default function DayTracker({ settings, ready, strikes, onUpdateSettings, onToggleStrike }: Props) {
  const [from, setFrom] = useState(settings.calendar_from ?? "");
  const [to, setTo] = useState(settings.calendar_to ?? "");
  const [label, setLabel] = useState(settings.calendar_label ?? "");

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

  return (
    <section className="stack">
      <div className="head">
        <h2>{settings.calendar_label || "Calendar"}</h2>
        {days.length > 0 && <span className="hint">{struck} / {days.length} struck off</span>}
      </div>
      <p className="hint">Pick a date range, then tap a day to strike it off as it passes. Changes save automatically.</p>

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

      {days.length === 0 ? (
        <p className="hint">Pick a from and to date above to lay out the days.</p>
      ) : (
        <div className="dtgrid">
          {months.map((m) => (
            <div key={m.key} className="dtmonth">
              <div className="dthead">{m.label}</div>
              {m.days.map((k) => {
                const on = !!strikes[k];
                return (
                  <button
                    key={k}
                    type="button"
                    className={`dtday${on ? " on" : ""}`}
                    aria-pressed={on}
                    aria-label={`${weekdayLabel(k)}, ${k}${on ? ", struck off" : ""}`}
                    onClick={() => onToggleStrike(k, !on)}
                  >
                    <span className="dtdate">{Number(k.slice(8))}</span>
                    <span className="dtdow">{weekdayLabel(k)}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
