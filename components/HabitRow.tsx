"use client";

import { useEffect, useState } from "react";
import { addDays, todayKey } from "@/lib/dates";
import { SESSIONS_369, formatAmount, fromClock, goalDir, isMinutes, toClock, isDone, targetOn, isSkip, levelCount, sessionCount, type Habit, type LogValue } from "@/lib/habits";

interface Props {
  habit: Habit;
  date: string;
  value: LogValue | undefined;
  streakDays: number;
  bestDays: number;
  /** First logged value, for progress toward a "down to" target. */
  startValue?: number | null;
  onChange: (v: LogValue | null) => void;
}

function asObject(v: LogValue | undefined, all: Record<string, number>): Record<string, number> {
  if (v === "skip") return {};
  if (v === true) return { ...all };
  if (v && typeof v === "object") return { ...v };
  return {};
}

export default function HabitRow({ habit: h, date, value, streakDays, bestDays, startValue, onChange }: Props) {
  const done = isDone(h, value, date);
  const skipped = isSkip(value);
  const best = bestDays > streakDays ? ` · best ${bestDays}` : "";
  const streakText = (streakDays ? ` · ${streakDays} day streak` : "") + best;
  const skipBtn = done && !skipped ? null : (
    <button type="button" className="skip" aria-pressed={skipped} title={skipped ? "Undo rest day" : "Rest day: keeps your streak"} onClick={() => onChange(skipped ? null : "skip")}>
      {skipped ? "Undo" : "Skip"}
    </button>
  );
  const cls = `row${done ? " done" : ""}${skipped ? " skipped" : ""}`;
  const clock = isMinutes(h.unit) && !!h.grow_pct;
  const show = (v: LogValue | undefined) => (typeof v === "number" ? (clock ? toClock(v) : String(v)) : "");
  const [text, setText] = useState(show(value));
  useEffect(() => { setText(show(value)); }, [value]);

  if (h.type === "check") {
    return (
      <div className={cls}>
        <button type="button" role="checkbox" aria-checked={done} aria-label={h.name} className="dot" onClick={() => onChange(done || skipped ? null : true)}>✓</button>
        <span onClick={() => onChange(done || skipped ? null : true)} style={{ cursor: "pointer" }}>
          <span className="name">{h.name}</span>{h.cue ? <span className="cue">↳ {h.cue}</span> : null}
          <span className="sub">{skipped ? "Rest day · streak kept" : streakDays ? `${streakDays} day streak${best}` : "No streak yet"}</span>
        </span>
        <span className="ctl">{skipBtn}</span>
      </div>
    );
  }

  if (h.type === "369") {
    const cur = asObject(value, { m: 1, a: 1, e: 1 });
    const toggle = (key: string) => {
      if (cur[key]) delete cur[key]; else cur[key] = 1;
      onChange(Object.keys(cur).length ? cur : null);
    };
    return (
      <div className={`${cls} wide`}>
        <button type="button" role="checkbox" aria-checked={done} aria-label={`Toggle ${h.name}`} className="dot" onClick={() => onChange((done || skipped || sessionCount(value) > 0) ? null : ({ m: 1, a: 1, e: 1 }))}>✓</button>
        <span><span className="name">{h.name}</span>{h.cue ? <span className="cue">↳ {h.cue}</span> : null}<span className="sub">{skipped ? "Rest day · streak kept" : <>3-6-9 · {sessionCount(value)} of 3 sessions{streakText}</>}</span></span>
        <span className="ctl">
          {SESSIONS_369.map((s) => (
            <button key={s.key} type="button" role="checkbox" aria-checked={!!cur[s.key]} aria-label={`${s.label}, write ${s.big}`} className={`seg${cur[s.key] ? " on" : ""}`} onClick={() => toggle(s.key)}>
              <b>{s.big}</b><span>{s.label}</span>
            </button>
          ))}
          {skipBtn}
        </span>
      </div>
    );
  }

  if (h.type === "levels") {
    const L = h.levels ?? 4;
    const all: Record<string, number> = {};
    for (let i = 1; i <= L; i++) all[String(i)] = 1;
    const cur = asObject(value, all);
    const toggle = (i: number) => {
      const k = String(i);
      if (cur[k]) delete cur[k]; else cur[k] = 1;
      onChange(Object.keys(cur).length ? cur : null);
    };
    return (
      <div className={`${cls} wide`}>
        <button type="button" role="checkbox" aria-checked={done} aria-label={`Toggle ${h.name}`} className="dot" onClick={() => onChange((done || skipped || levelCount(h, value) > 0) ? null : (all))}>✓</button>
        <span><span className="name">{h.name}</span>{h.cue ? <span className="cue">↳ {h.cue}</span> : null}<span className="sub">{skipped ? "Rest day · streak kept" : <>{levelCount(h, value)} of {L}{h.unit ?? ""}{streakText}</>}</span></span>
        <span className="ctl">
          {Array.from({ length: L }, (_, n) => n + 1).map((i) => (
            <button key={i} type="button" role="checkbox" aria-checked={!!cur[String(i)]} aria-label={`${i}${h.unit ?? ""}`} className={`seg${cur[String(i)] ? " on" : ""}`} onClick={() => toggle(i)}>
              <b>{i}{h.unit ?? ""}</b>
            </button>
          ))}
          {skipBtn}
        </span>
      </div>
    );
  }

  // number
  const target = targetOn(h, date);
  const num = typeof value === "number" ? value : undefined;
  const down = goalDir(h) === "max";
  // "Down to" targets (weight): progress runs from your first logged value to the target.
  const pct = !target ? (num === undefined ? 0 : 100)
    : down
      ? num === undefined ? 0
        : num <= target ? 100
        : startValue && startValue > target ? Math.max(0, Math.min(100, Math.round(((startValue - num) / (startValue - target)) * 100))) : 0
      : Math.min(100, Math.round(((num ?? 0) / target) * 100));
  const gap = down && target && num !== undefined ? (num > target ? ` · ${Math.round((num - target) * 10) / 10} to go` : " · reached") : "";
  const commit = () => {
    const t = text.trim();
    if (t === "") { if (num !== undefined) onChange(null); return; }
    const n = clock ? fromClock(t) : Number(t);
    if (!Number.isNaN(n) && n !== num) onChange(n);
  };
  return (
    <div className={cls}>
      <button type="button" role="checkbox" aria-checked={done} aria-label={`Toggle ${h.name}`} className="dot" onClick={() => onChange((value !== undefined) ? null : (target > 0 ? target : 1))}>✓</button>
      <span>
        <span className="name">{h.name}</span>{h.cue ? <span className="cue">↳ {h.cue}</span> : null}
        <span className="sub">{skipped ? "Rest day · streak kept" : target ? (h.grow_pct && !down ? `${date === todayKey() ? "Today" : "Goal"}: ${formatAmount(target, h.unit)} · ${targetOn(h, addDays(date, 1)) > target ? `next day ${formatAmount(targetOn(h, addDays(date, 1)), h.unit)} · +${h.grow_pct}% a day` : "full amount reached"}` : `${down ? "Target" : "Goal"} ${formatAmount(target, h.unit)}${gap}`) : "Log daily"}{streakText}</span>
        <span className="bar"><i style={{ width: `${pct}%` }} /></span>
      </span>
      <span className="ctl">
        <input type={clock ? "text" : "number"} inputMode={clock ? "numeric" : "decimal"} placeholder={clock ? "m:ss" : undefined} step="any" min="0" aria-label={h.name} value={text} onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} />
        <span className="unit">{clock ? "min:sec" : h.unit ?? ""}</span>
        {skipBtn}
      </span>
    </div>
  );
}
