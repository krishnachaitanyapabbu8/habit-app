"use client";

import { addDays, dayNum, diff, dow, longLabel } from "@/lib/dates";
import { bestStreak, isDone, isSkip, streak, type Habit, type LogValue, type Logs, type Notes, type Settings } from "@/lib/habits";
import HabitRow from "./HabitRow";
import Journal from "./Journal";
import WeeklyScore from "./WeeklyScore";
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
  const doneToday = active.filter((h) => isDone(h, logs[sel]?.[h.id])).length;
  const pct = total ? doneToday / total : 0;
  const C = 2 * Math.PI * 44;

  let week = 0, cells = 0;
  for (let i = 0; i < 7; i++) {
    const k = addDays(today, -i);
    for (const h of habits) {
      const v = logs[k]?.[h.id];
      if (isSkip(v)) continue;
      cells++;
      if (isDone(h, v)) week++;
    }
  }
  let best = 0, bestName = "";
  for (const h of habits) { const s = streak(h, logs, today); if (s > best) { best = s; bestName = h.name; } }

  const span = diff(settings.challenge_start, settings.wedding_date) + 1;
  const dayN = Math.max(0, Math.min(span, diff(settings.challenge_start, today) + 1));
  const days = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13));

  return (
    <>
      <nav className="nav" aria-label="Day">
        <button aria-label="Previous day" onClick={() => setSel(addDays(sel, -1))}>‹</button>
        <div className="date">{sel === today ? `Today · ${longLabel(sel)}` : longLabel(sel)}</div>
        {sel !== today && <button className="todaybtn" onClick={() => setSel(today)}>Today</button>}
        <button aria-label="Next day" disabled={sel >= today} onClick={() => setSel(addDays(sel, 1))}>›</button>
      </nav>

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

      <section className="stack">
        <div className="head">
          <h2>{sel === today ? "Today" : longLabel(sel)}</h2>
          <button className="link" onClick={onEdit}>Edit habits</button>
        </div>
        {habits.map((h) => (
          <HabitRow key={h.id} habit={h} value={logs[sel]?.[h.id]} streakDays={streak(h, logs, today)} bestDays={bestStreak(h, logs, today)} onChange={(v) => onLog(h, sel, v)} />
        ))}
      </section>

      <Journal key={sel} date={sel} entry={notes[sel]} ready={notesReady} onSave={(n) => onNote(sel, n)} />

      <section className="stack">
        <h2>Last 14 days</h2>
        <div className="gwrap">
          <div className="g" style={{ gridTemplateColumns: "minmax(110px,auto) repeat(14,1fr)" }}>
            <span />
            {days.map((k) => <span key={k} className="hd">{dayNum(k)}<br />{dow(k)}</span>)}
            {habits.map((h) => (
              <Row key={h.id} h={h} days={days} logs={logs} sel={sel} />
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

function Row({ h, days, logs, sel }: { h: Habit; days: string[]; logs: Logs; sel: string }) {
  return (
    <>
      <span className="hn">{h.name}</span>
      {days.map((k) => {
        const v = logs[k]?.[h.id];
        const on = isDone(h, v);
        const rest = isSkip(v);
        return <span key={k} className={`c${on ? " on" : ""}${rest ? " rest" : ""}${k === sel ? " now" : ""}`} title={`${h.name} · ${k}${on ? " · done" : rest ? " · rest day" : ""}`} />;
      })}
    </>
  );
}
