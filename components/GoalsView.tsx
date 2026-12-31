"use client";

import { useState } from "react";
import type { YearGoal } from "@/lib/habits";

interface Props {
  ready: boolean;
  goals: YearGoal[];
  onAdd: (title: string) => void;
  onDelete: (g: YearGoal) => void;
}

/** A plain list of your goals: write one, see them all, delete one. */
export default function GoalsView({ ready, goals, onAdd, onDelete }: Props) {
  const [title, setTitle] = useState("");

  if (!ready) {
    return (
      <section className="stack">
        <h2>Goals</h2>
        <p className="hint bad">To use this, run supabase/migration-016-year-goals.sql in Supabase, then reload.</p>
      </section>
    );
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const t = title.trim();
    if (!t) return;
    onAdd(t);
    setTitle("");
  }

  return (
    <section className="stack">
      <div className="head"><h2>Goals</h2><span className="hint">{goals.length}</span></div>
      <form className="dtform rptform" onSubmit={submit}>
        <input aria-label="Write a goal" placeholder="Write a goal…" maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
        <button className="primary" disabled={!title.trim()}>Add goal</button>
      </form>
      {goals.length === 0 && <p className="hint">No goals yet.</p>}
      {goals.map((g) => (
        <div key={g.id} className="card glcard">
          <div className="glhead">
            <b>{g.title}</b>
            <button type="button" className="x" aria-label={`Delete goal ${g.title}`} onClick={() => onDelete(g)}>✕</button>
          </div>
        </div>
      ))}
    </section>
  );
}
