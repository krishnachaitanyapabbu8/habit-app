"use client";

import { useState } from "react";
import type { Plan } from "@/lib/habits";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

interface Draft { title: string; text: string }

const toDrafts = (plan: Plan | null): Draft[] =>
  DAYS.map((_, i) => ({ title: plan?.[String(i)]?.title ?? "", text: (plan?.[String(i)]?.items ?? []).join("\n") }));

/** One title and one exercise per line for each weekday. A day left empty is a rest day. */
export default function WorkoutPlanEditor({ plan, onSave }: { plan: Plan | null; onSave: (plan: Plan | null) => void }) {
  const [days, setDays] = useState<Draft[]>(() => toDrafts(plan));
  const [saved, setSaved] = useState(false);

  const set = (i: number, patch: Partial<Draft>) => {
    setDays(days.map((d, j) => (j === i ? { ...d, ...patch } : d)));
    setSaved(false);
  };

  function save() {
    const out: Plan = {};
    days.forEach((d, i) => {
      const items = d.text.split("\n").map((s) => s.trim()).filter(Boolean);
      if (items.length) out[String(i)] = { title: d.title.trim(), items };
    });
    onSave(Object.keys(out).length ? out : null);
    setSaved(true);
  }

  return (
    <div className="plan">
      <p className="hint">Type one exercise per line, with sets and reps if you like (for example “Bench press 4×8”). Leave a day empty for a rest day: it shows blank and is not counted.</p>
      {DAYS.map((name, i) => (
        <div className="pday" key={name}>
          <b>{name}{!days[i].text.trim() ? " · rest day" : ""}</b>
          <input aria-label={`${name} workout name`} placeholder="Workout name (Push, Legs…)" maxLength={40} value={days[i].title} onChange={(e) => set(i, { title: e.target.value })} />
          <textarea aria-label={`${name} exercises`} placeholder={"Bench press 4×8\nIncline dumbbell press 3×10"} value={days[i].text} onChange={(e) => set(i, { text: e.target.value })} />
        </div>
      ))}
      <div className="btnrow">
        <button type="button" className="primary" onClick={save}>Save plan</button>
        {plan && <button type="button" className="mini" onClick={() => { if (window.confirm("Remove the workout plan? Gym goes back to a simple tick.")) { onSave(null); setDays(toDrafts(null)); } }}>Remove plan</button>}
        {saved && <span className="hint" role="status">Saved</span>}
      </div>
    </div>
  );
}
