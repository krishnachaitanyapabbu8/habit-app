"use client";

import { useState } from "react";
import { addDays, diff, monthDay } from "@/lib/dates";
import { bestStreak, streak, type Habit, type Logs, type Notes, type Settings } from "@/lib/habits";
import TrendChart, { type Point } from "./TrendChart";
import { byWeekday, daysBetween, overall, perDay, perfectDays, perHabit, weekly } from "@/lib/insights";

type Range = "7" | "30" | "all";
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

interface Props {
  habits: Habit[];
  logs: Logs;
  notes: Notes;
  settings: Settings;
  today: string;
}

export default function InsightsView({ habits, logs, notes, settings, today }: Props) {
  const [range, setRange] = useState<Range>("30");

  const first = settings.challenge_start <= today ? settings.challenge_start : today;
  const from = range === "all" ? first : addDays(today, -(Number(range) - 1));
  const days = daysBetween(from < first ? first : from, today);
  const total = overall(habits, logs, days);
  const perfect = perfectDays(habits, logs, days);
  const habitRates = perHabit(habits, logs, days).sort((a, b) => a.rate.pct - b.rate.pct);
  const wk = byWeekday(habits, logs, days);
  const seen = wk.map((r, i) => ({ r, i })).filter((x) => x.r.possible > 0);
  const bestDow = seen.length ? seen.reduce((b, x) => (x.r.pct > b.r.pct ? x : b)).i : -1;
  const worstDow = seen.length ? seen.reduce((b, x) => (x.r.pct < b.r.pct ? x : b)).i : -1;
  const weeks = weekly(habits, logs, today, 8);

  const challengeDays = daysBetween(settings.challenge_start, settings.wedding_date);
  const cells = perDay(habits, logs, challengeDays);

  const moodDays = days.filter((k) => notes[k]?.mood);
  const moodAvg = moodDays.length ? moodDays.reduce((s, k) => s + (notes[k].mood ?? 0), 0) / moodDays.length : null;

  const longest = habits.reduce<{ n: number; name: string }>((b, h) => {
    const n = bestStreak(h, logs, today);
    return n > b.n ? { n, name: h.name } : b;
  }, { n: 0, name: "" });
  const current = habits.reduce<{ n: number; name: string }>((b, h) => {
    const n = streak(h, logs, today);
    return n > b.n ? { n, name: h.name } : b;
  }, { n: 0, name: "" });

  const trends = habits.flatMap((h) => {
    if (h.type !== "number") return [];
    const pts: Point[] = [];
    for (const k of days) { const v = logs[k]?.[h.id]; if (typeof v === "number") pts.push({ day: k, value: v }); }
    return pts.length ? [{ h, pts }] : [];
  });

  const toughest = habitRates.find((r) => r.rate.possible > 0);

  return (
    <div className="stack">
      <div className="seg2" role="radiogroup" aria-label="Range">
        {([["7", "7 days"], ["30", "30 days"], ["all", "Whole challenge"]] as [Range, string][]).map(([v, label]) => (
          <button key={v} role="radio" aria-checked={range === v} onClick={() => setRange(v)}>{label}</button>
        ))}
      </div>

      <section className="summary insights">
        <div className="facts">
          <div className="fact"><b>{total.pct}%</b><span>Completion</span></div>
          <div className="fact"><b>{perfect}</b><span>Perfect days</span></div>
          <div className="fact"><b>{current.n} d</b><span>{current.n ? `Streak: ${current.name}` : "No streak yet"}</span></div>
          <div className="fact"><b>{longest.n} d</b><span>{longest.n ? `Best: ${longest.name}` : "Best streak"}</span></div>
        </div>
      </section>

      {total.possible > 0 && toughest && (
        <p className="tip card" role="note">
          <b>Focus:</b> “{toughest.habit.name}” is your toughest habit at {toughest.rate.pct}%.
          {seen.length > 1 && bestDow !== worstDow ? <> {WEEKDAYS[worstDow]} is your weakest day ({wk[worstDow].pct}%) and {WEEKDAYS[bestDow]} your strongest ({wk[bestDow].pct}%).</> : null}
          {moodAvg !== null && <> Average mood {moodAvg.toFixed(1)} / 5 over {moodDays.length} logged days.</>}
        </p>
      )}

      {trends.length > 0 && (
        <>
          <h2>Trends</h2>
          {trends.map(({ h, pts }) => (
            <TrendChart key={h.id} name={h.name} unit={h.unit ?? ""} points={pts} from={days[0]} to={days[days.length - 1]} goal={h.target || null} />
          ))}
        </>
      )}

      <h2>By habit</h2>
      <div className="card bars">
        {habitRates.map(({ habit, rate }) => (
          <div className="brow" key={habit.id}>
            <span className="bn">{habit.name}</span>
            <span className="bt" role="img" aria-label={`${rate.pct}% (${rate.done} of ${rate.possible})`}><i style={{ width: `${rate.pct}%` }} /></span>
            <span className="bp">{rate.possible ? `${rate.pct}%` : "–"}</span>
          </div>
        ))}
      </div>

      <h2>By weekday</h2>
      <div className="card dows">
        {wk.map((r, i) => (
          <div key={i} className="dcol" title={`${WEEKDAYS[i]} · ${r.pct}%`}>
            <span className="dv">{r.possible ? `${r.pct}%` : "–"}</span>
            <span className="dbar"><i style={{ height: `${r.pct}%` }} /></span>
            <span className="dl">{WEEKDAYS[i]}</span>
          </div>
        ))}
      </div>

      <h2>Weekly trend</h2>
      <div className="card bars">
        {weeks.map(({ start, rate }) => (
          <div className="brow" key={start}>
            <span className="bn">Week of {monthDay(start)}</span>
            <span className="bt" role="img" aria-label={`${rate.pct}%`}><i style={{ width: `${rate.pct}%` }} /></span>
            <span className="bp">{rate.possible ? `${rate.pct}%` : "–"}</span>
          </div>
        ))}
      </div>

      <h2>Challenge heatmap</h2>
      <div className="card">
        <div className="heat" role="img" aria-label="Daily completion across the whole challenge">
          {cells.map(({ day, rate }) => {
            const future = diff(today, day) > 0;
            const style = !future && rate.possible ? { background: `color-mix(in srgb, var(--good) ${Math.max(12, rate.pct)}%, var(--line))` } : undefined;
            return <span key={day} className={`hc${future ? " fut" : ""}${day === today ? " now" : ""}`} style={style} title={`${monthDay(day)} · ${future ? "upcoming" : rate.possible ? `${rate.pct}%` : "no data"}`} />;
          })}
        </div>
        <p className="hint">Darker green means more habits done. Grey means nothing logged yet.</p>
      </div>
    </div>
  );
}
