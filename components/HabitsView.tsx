"use client";

import { useEffect, useRef, useState } from "react";
import { addDays, dayNum, diff, dow, longLabel } from "@/lib/dates";
import { bestStreak, firstValue, goalDir, isDone, isSkip, streak, type Habit, type LogValue, type Logs, type Notes, type Settings } from "@/lib/habits";
import HabitRow from "./HabitRow";
import Journal from "./Journal";
import Confetti from "./Confetti";
import WeeklyScore from "./WeeklyScore";
import CoachCard from "./CoachCard";
import { coachInsights } from "@/lib/coach";
import { weekScore } from "@/lib/insights";

interface Props {
  habits: Habit[];
  logs: Logs;
  settings: Settings;
  notes: Notes;
  notesReady: boolean;
  onNote: (date: string, n: { note: string; mood: number | null }) => void;
  today: string;
  sel: string;
  setSel: (k: string) => void;
  onLog: (h: Habit, date: string, v: LogValue | null) => void;
  onEdit: () => void;
  /** Starts a fresh year from tomorrow (resets streaks). Undefined hides the button. */
  onFreshStart?: () => void;
  freshReady?: boolean;
}

export default function HabitsView({ habits, logs, settings, notes, notesReady, onNote, today, sel, setSel, onLog, onEdit, onFreshStart, freshReady }: Props) {
  const active = habits.filter((h) => !isSkip(logs[sel]?.[h.id]));
  const total = active.length;
  const doneToday = active.filter((h) => isDone(h, logs[sel]?.[h.id], sel)).length;
  const pct = total ? doneToday / total : 0;
  const perfect = total > 0 && doneToday === total;

  // Confetti only when the day you are looking at flips to perfect, never on first load or when changing days.
  const seen = useRef<{ sel: string; perfect: boolean } | null>(null);
  const [burst, setBurst] = useState(0);
  useEffect(() => {
    const prev = seen.current;
    if (prev && prev.sel === sel && !prev.perfect && perfect) setBurst((b) => b + 1);
    seen.current = { sel, perfect };
  }, [sel, perfect]);
  useEffect(() => {
    if (!burst) return;
    const id = setTimeout(() => setBurst(0), 2200);
    return () => clearTimeout(id);
  }, [burst]);
  const C = 2 * Math.PI * 44;

  let week = 0, cells = 0;
  for (let i = 0; i < 7; i++) {
    const k = addDays(today, -i);
    for (const h of habits) {
      const v = logs[k]?.[h.id];
      if (isSkip(v)) continue;
      cells++;
      if (isDone(h, v, k)) week++;
    }
  }
  let best = 0, bestName = "";
  for (const h of habits) { const s = streak(h, logs, today, settings.streak_from); if (s > best) { best = s; bestName = h.name; } }

  const isOpen = (h: Habit) => { const v = logs[sel]?.[h.id]; return !isDone(h, v, sel) && !isSkip(v); };
  const open = habits.filter(isOpen);
  const finished = habits.filter((h) => !isOpen(h));
  const renderRow = (h: Habit) => (
    <HabitRow key={h.id} habit={h} date={sel} value={logs[sel]?.[h.id]} streakDays={streak(h, logs, today, settings.streak_from)} bestDays={bestStreak(h, logs, today, settings.streak_from)} startValue={goalDir(h) === "max" ? firstValue(h, logs) : null} onChange={(v) => onLog(h, sel, v)} />
  );

  const span = diff(settings.challenge_start, settings.wedding_date) + 1;
  const dayN = Math.max(0, Math.min(span, diff(settings.challenge_start, today) + 1));
  // After a fresh start the grid becomes a full year from that date (scrollable); before it, the last 14 days.
  const yearFrom = settings.streak_from;
  const days = yearFrom
    ? Array.from({ length: 365 }, (_, i) => addDays(yearFrom, i))
    : Array.from({ length: 14 }, (_, i) => addDays(today, i - 13));
  const wrapRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = wrapRef.current;
    if (!el || !yearFrom) return;
    const i = Math.max(0, diff(yearFrom, today));
    el.scrollLeft = Math.max(0, i * 30 - el.clientWidth / 2 + 120); // keep today near the middle
  }, [yearFrom, today]);

  return (
    <>
      <nav className="nav" aria-label="Day">
        <button aria-label="Previous day" onClick={() => setSel(addDays(sel, -1))}>‹</button>
        <div className="date">{sel === today ? `Today · ${longLabel(sel)}` : longLabel(sel)}</div>
        {sel !== today && <button className="todaybtn" onClick={() => setSel(today)}>Today</button>}
        <button aria-label="Next day" disabled={sel >= today} onClick={() => setSel(addDays(sel, 1))}>›</button>
      </nav>

      {burst > 0 && <Confetti key={burst} />}
      <section className="summary">
        <div className="ring">
          <svg width="104" height="104" viewBox="0 0 104 104" aria-hidden="true">
            <circle className="track" cx="52" cy="52" r="44" fill="none" strokeWidth="9" />
            <circle className="fill" cx="52" cy="52" r="44" fill="none" strokeWidth="9" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - pct)} />
          </svg>
          <div className="num"><div>{doneToday}/{total}<small>{habits.length - total ? `${habits.length - total} resting` : "done"}</small></div></div>
        </div>
        <div className="facts">
          <div className="fact"><b>{dayN} / {span}</b><span>Challenge day</span></div>
          <div className="fact"><b>{Math.round(cells ? (week / cells) * 100 : 0)}%</b><span>Last 7 days</span></div>
          <div className="fact"><b>{best} d</b><span>{best ? `Best streak: ${bestName}` : "No streak yet"}</span></div>
        </div>
      </section>

      <WeeklyScore score={weekScore(habits, logs, today)} />
      <CoachCard insights={coachInsights(habits, logs, notes, settings, today).slice(0, 3)} onEdit={onEdit} />

      <section className="stack">
        <div className="head">
          <h2>{sel === today ? "Today" : longLabel(sel)}</h2>
          <button className="link" onClick={onEdit}>Edit habits</button>
        </div>
        {perfect && <p className="perfect" role="status">Perfect day. Every habit done.</p>}
        {open.map(renderRow)}
        {open.length === 0 && !perfect && habits.length > 0 && <p className="hint card">Nothing left open. Rest days and finished habits are below.</p>}
        {finished.length > 0 && (
          <details className="doneBox" open>
            <summary>Completed and rest days ({finished.length})</summary>
            <div className="stack">{finished.map(renderRow)}</div>
          </details>
        )}
      </section>

      <Journal key={sel} date={sel} entry={notes[sel]} ready={notesReady} onSave={(n) => onNote(sel, n)} />

      <section className="stack">
        <h2>{yearFrom ? "Your year" : "Last 14 days"}</h2>
        <div className="gwrap" ref={wrapRef}>
          <div className={`g${yearFrom ? " year" : ""}`} style={{ gridTemplateColumns: yearFrom ? `minmax(110px,auto) repeat(${days.length},26px)` : "minmax(110px,auto) repeat(14,1fr)" }}>
            <span className="hn corner" />
            {days.map((k, i) => <span key={k} className="hd">{yearFrom ? <i className="mo">{dayNum(k) === 1 || i === 0 ? monthName(k) : ""}</i> : null}{dayNum(k)}<br />{dow(k)}</span>)}
            {habits.map((h) => (
              <Row key={h.id} h={h} days={days} logs={logs} sel={sel} today={today} />
            ))}
          </div>
        </div>
        {!yearFrom && onFreshStart && (
          freshReady ? (
            <div className="yearcta">
              <span>Want a full year to fill in, starting tomorrow?</span>
              <button type="button" className="mini" onClick={() => { if (window.confirm("Start a fresh year from tomorrow? Streaks reset to 0; your logs are kept. You can undo this in Settings.")) onFreshStart(); }}>Start my year tomorrow</button>
            </div>
          ) : <p className="hint bad">To start a year-long grid, run supabase/migration-009-fresh-start.sql in Supabase, then reload.</p>
        )}
      </section>
    </>
  );
}

const monthName = (k: string) => new Date(`${k}T00:00:00Z`).toLocaleString("en-US", { month: "short", timeZone: "UTC" });

function Row({ h, days, logs, sel, today }: { h: Habit; days: string[]; logs: Logs; sel: string; today: string }) {
  // A day only counts as missed once the habit existed (added that day, or logged earlier) and the day is over.
  const firstLog = Object.keys(logs).filter((k) => logs[k]?.[h.id] !== undefined).sort()[0];
  const since = [h.created, firstLog].filter((x): x is string => !!x).sort()[0];
  return (
    <>
      <span className="hn">{h.name}</span>
      {days.map((k) => {
        const v = logs[k]?.[h.id];
        const on = isDone(h, v, k);
        const rest = isSkip(v);
        const past = !on && !rest && k < today;
        const before = past && !(!!since && k >= since); // habit didn't exist yet
        const miss = past && !before;
        return <span key={k} className={`c${on ? " on" : ""}${rest ? " rest" : ""}${miss ? " miss" : ""}${before ? " before" : ""}${k === sel ? " now" : ""}`} title={`${h.name} · ${k}${on ? " · done" : rest ? " · rest day" : miss ? " · missed" : before ? " · before this habit was added" : ""}`}>{miss ? "✗" : ""}</span>;
      })}
    </>
  );
}
