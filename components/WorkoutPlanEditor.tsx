"use client";

import { useState } from "react";
import type { Plan } from "@/lib/habits";

interface Draft { name: string; text: string }

const toDrafts = (plan: Plan | null): Draft[] =>
  plan?.workouts?.length
    ? plan.workouts.map((w) => ({ name: w.name, text: w.items.join("\n") }))
    : [{ name: "Upper", text: "" }, { name: "Lower", text: "" }];

/** The rotation of workouts. Order matters: after you do one, the next in the list is suggested. */
export default function WorkoutPlanEditor({ plan, onSave }: { plan: Plan | null; onSave: (plan: Plan | null) => void }) {
  const [list, setList] = useState<Draft[]>(() => toDrafts(plan));
  const [saved, setSaved] = useState(false);

  const change = (next: Draft[]) => { setList(next); setSaved(false); };
  const set = (i: number, patch: Partial<Draft>) => change(list.map((d, j) => (j === i ? { ...d, ...patch } : d)));
  const move = (i: number, by: number) => {
    const j = i + by;
    if (j < 0 || j >= list.length) return;
    const next = [...list];
    [next[i], next[j]] = [next[j], next[i]];
    change(next);
  };

  function save() {
    const workouts = list
      .map((d) => ({ name: d.name.trim() || "Workout", items: d.text.split("\n").map((s) => s.trim()).filter(Boolean) }))
      .filter((w) => w.items.length);
    onSave(workouts.length ? { workouts } : null);
    setSaved(true);
  }

  return (
    <div className="plan">
      <p className="hint">Add each workout (Upper, Lower…) with one exercise per line, sets and reps included if you like. The order is your rotation: after you do one, the next is suggested. You choose rest days from the Gym row.</p>
      {list.map((d, i) => (
        <div className="pday" key={i}>
          <div className="btnrow">
            <b>Workout {i + 1}</b>
            <button type="button" className="mini" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
            <button type="button" className="mini" aria-label="Move down" disabled={i === list.length - 1} onClick={() => move(i, 1)}>↓</button>
            {list.length > 1 && <button type="button" className="mini" onClick={() => change(list.filter((_, j) => j !== i))}>Remove</button>}
          </div>
          <input aria-label={`Workout ${i + 1} name`} placeholder="Name (Upper, Lower, Push…)" maxLength={40} value={d.name} onChange={(e) => set(i, { name: e.target.value })} />
          <textarea aria-label={`Workout ${i + 1} exercises`} placeholder={"Bench press 4×8\nRow 3×10"} value={d.text} onChange={(e) => set(i, { text: e.target.value })} />
        </div>
      ))}
      <div className="btnrow">
        <button type="button" className="mini" onClick={() => change([...list, { name: "", text: "" }])}>Add workout</button>
        <button type="button" className="primary" onClick={save}>Save workouts</button>
        {plan && <button type="button" className="mini" onClick={() => { if (window.confirm("Remove all workouts? Gym goes back to a simple tick.")) { onSave(null); setList(toDrafts(null)); } }}>Remove all</button>}
        {saved && <span className="hint" role="status">Saved</span>}
      </div>
    </div>
  );
}
