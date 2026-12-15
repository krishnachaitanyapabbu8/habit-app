"use client";

import { useEffect, useState } from "react";
import { SESSIONS_369, chosenWorkout, isDone, isSkip, levelCount, sessionCount, workouts, type Habit, type LogValue } from "@/lib/habits";

interface Props {
  habit: Habit;
  /** Index of the workout the rotation suggests for this day. */
  suggested: number;
  value: LogValue | undefined;
  streakDays: number;
  bestDays: number;
  onChange: (v: LogValue | null) => void;
}

function asObject(v: LogValue | undefined, all: Record<string, number>): Record<string, number> {
  if (v === "skip") return {};
  if (v === true) return { ...all };
  if (v && typeof v === "object") return { ...v };
  return {};
}

export default function HabitRow({ habit: h, suggested, value, streakDays, bestDays, onChange }: Props) {
  const done = isDone(h, value);
  const skipped = isSkip(value);
  const best = bestDays > streakDays ? ` · best ${bestDays}` : "";
  const streakText = (streakDays ? ` · ${streakDays} day streak` : "") + best;
  const skipBtn = done && !skipped ? null : (
    <button type="button" className="skip" aria-pressed={skipped} title={skipped ? "Undo rest day" : "Rest day: keeps your streak"} onClick={() => onChange(skipped ? null : "skip")}>
      {skipped ? "Undo" : "Skip"}
    </button>
  );
  const cls = `row${done ? " done" : ""}${skipped ? " skipped" : ""}`;
  const [text, setText] = useState(typeof value === "number" ? String(value) : "");
  useEffect(() => { setText(typeof value === "number" ? String(value) : ""); }, [value]);

  const ws = workouts(h);
  if (h.plan && ws.length) {
    const cue = h.cue ? <span className="cue">↳ {h.cue}</span> : null;
    const start = (i: number) => onChange({ w: i + 1, n: ws[i].items.length });
    const pick = (v: string) => {
      if (v === "rest") onChange("skip");
      else if (v === "none") onChange(null);
      else if (v !== "") start(Number(v));
    };
    if (skipped) {
      return (
        <div className="row rest">
          <span className="dot" aria-hidden="true">·</span>
          <span><span className="name">{h.name}</span><span className="sub">Rest day · not counted</span></span>
          <span className="ctl">{skipBtn}</span>
        </div>
      );
    }
    const chosen = chosenWorkout(h, value);
    if (!chosen) {
      const sug = ws[suggested] ?? ws[0];
      return (
        <div className={`${cls} wide`}>
          <span className="dot" aria-hidden="true">✓</span>
          <span><span className="name">{h.name}</span>{cue}<span className="sub">Pick today's workout{streakText}</span></span>
          <span className="ctl wpick">
            <button type="button" className="primary" onClick={() => start(ws.indexOf(sug))}>Start {sug.name}</button>
            <select aria-label={`Choose a workout for ${h.name}`} value="" onChange={(e) => pick(e.target.value)}>
              <option value="">Other…</option>
              {ws.map((w, i) => <option key={i} value={i}>{w.name}{i === suggested ? " (next)" : ""}</option>)}
              <option value="rest">Rest day</option>
            </select>
          </span>
        </div>
      );
    }
    const items = chosen.workout.items;
    const base: Record<string, number> = { w: chosen.index + 1, n: items.length };
    const all: Record<string, number> = { ...base };
    items.forEach((_, i) => { all[String(i)] = 1; });
    const cur = asObject(value, all);
    cur.w = base.w;
    cur.n = base.n;
    const ticked = Object.keys(cur).filter((k) => k !== "n" && k !== "w" && cur[k]).length;
    const toggle = (i: number) => {
      const k = String(i);
      if (cur[k]) delete cur[k]; else cur[k] = 1;
      onChange(cur);
    };
    return (
      <div className={`${cls} wide`}>
        <button type="button" role="checkbox" aria-checked={done} aria-label={`Toggle all of ${chosen.workout.name}`} className="dot" onClick={() => onChange(done || ticked > 0 ? base : all)}>✓</button>
        <span>
          <span className="name">{h.name} · {chosen.workout.name}</span>{cue}
          <span className="sub">{ticked} of {items.length} exercises{streakText}</span>
        </span>
        <select className="wchange" aria-label={`Change ${h.name} workout`} value={chosen.index} onChange={(e) => pick(e.target.value)}>
          {ws.map((w, i) => <option key={i} value={i}>{w.name}</option>)}
          <option value="rest">Rest day</option>
          <option value="none">Not picked</option>
        </select>
        <details className="exlist" open={ticked > 0 && !done}>
          <summary>Exercises</summary>
          <div className="exitems">
            {items.map((name, i) => (
              <button key={i} type="button" role="checkbox" aria-checked={!!cur[String(i)]} className={`ex${cur[String(i)] ? " on" : ""}`} onClick={() => toggle(i)}>
                <span className="exbox" aria-hidden="true">{cur[String(i)] ? "✓" : ""}</span>
                <span>{name}</span>
              </button>
            ))}
          </div>
        </details>
      </div>
    );
  }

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
  const target = h.target ?? 0;
  const num = typeof value === "number" ? value : undefined;
  const pct = target ? Math.min(100, Math.round(((num ?? 0) / target) * 100)) : num === undefined ? 0 : 100;
  const commit = () => {
    const t = text.trim();
    if (t === "") { if (num !== undefined) onChange(null); return; }
    const n = Number(t);
    if (!Number.isNaN(n) && n !== num) onChange(n);
  };
  return (
    <div className={cls}>
      <button type="button" role="checkbox" aria-checked={done} aria-label={`Toggle ${h.name}`} className="dot" onClick={() => onChange((value !== undefined) ? null : (target > 0 ? target : 1))}>✓</button>
      <span>
        <span className="name">{h.name}</span>{h.cue ? <span className="cue">↳ {h.cue}</span> : null}
        <span className="sub">{skipped ? "Rest day · streak kept" : target ? `Goal ${target.toLocaleString("en-IN")} ${h.unit ?? ""}` : "No goal set: any number counts as done"}{streakText}</span>
        <span className="bar"><i style={{ width: `${pct}%` }} /></span>
      </span>
      <span className="ctl">
        <input type="number" inputMode="decimal" step="any" min="0" aria-label={h.name} value={text} onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} />
        <span className="unit">{h.unit ?? ""}</span>
        {skipBtn}
      </span>
    </div>
  );
}
