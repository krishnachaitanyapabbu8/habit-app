"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { addDays, dayNum, diff, dow, dowIndex, longLabel, monthDay } from "@/lib/dates";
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
}

export default function HabitsView({ habits, logs, settings, notes, notesReady, onNote, today, sel, setSel, onLog, onEdit }: Props) {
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
  const days = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13));
  // Group the days into Monday-to-Sunday weeks so the grid can show a gap and a label per week.
  const weeks = days.reduce<{ start: string; days: string[] }[]>((acc, k) => {
    const last = acc[acc.length - 1];
    if (last && dowIndex(k) !== 0) last.days.push(k); else acc.push({ start: k, days: [k] });
    return acc;
  }, []);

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
        <h2>Last 14 days</h2>
        <div className="gwrap">
          <div className="g" style={{ gridTemplateColumns: `minmax(110px,auto) ${days.map((k, i) => (i > 0 && dowIndex(k) === 0 ? "10px " : "") + "1fr").join(" ")}` }}>
            <span />
            {weeks.map((w, i) => (
              <Fragment key={w.start}>
                {i > 0 && <span className="wsp" />}
                <span className={`wk${w.days.includes(today) ? " cur" : ""}`} style={{ gridColumn: `span ${w.days.length}` }} title={`Week of ${monthDay(w.start)}`}>{w.days.length >= 3 ? `${monthDay(w.start)} to ${dayNum(w.days[w.days.length - 1])}` : ""}</span>
              </Fragment>
            ))}
            <span />
            {days.map((k) => <Fragment key={k}>{dowIndex(k) === 0 && k !== days[0] && <span className="wsp" />}<span className="hd">{dayNum(k)}<br />{dow(k)}</span></Fragment>)}
            {habits.map((h) => (
              <Row key={h.id} h={h} days={days} logs={logs} sel={sel} today={today} from={settings.challenge_start} />
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

function Row({ h, days, logs, sel, today, from }: { h: Habit; days: string[]; logs: Logs; sel: string; today: string; from: string }) {
  // A day only counts as missed once the habit existed (added that day, or logged earlier) and the day is over.
  const firstLog = Object.keys(logs).filter((k) => logs[k]?.[h.id] !== undefined).sort()[0];
  const first = [h.created, firstLog].filter((x): x is string => !!x).sort()[0];
  const since = first && first < from ? from : first; // nothing counts before the challenge start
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
        return <Fragment key={k}>{dowIndex(k) === 0 && k !== days[0] && <span className="wsp" />}<span className={`c${on ? " on" : ""}${rest ? " rest" : ""}${miss ? " miss" : ""}${before ? " before" : ""}${k === sel ? " now" : ""}`} title={`${h.name} · ${k}${on ? " · done" : rest ? " · rest day" : miss ? " · missed" : before ? " · before this habit was added" : ""}`}>{miss ? "✗" : ""}</span></Fragment>;
      })}
    </>
  );
}
