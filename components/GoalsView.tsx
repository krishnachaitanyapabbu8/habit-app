"use client";

import { useState } from "react";
import { diff, monthDay } from "@/lib/dates";
import { STATUSES, goalProgress, isOverdue, milestonesOf, nextMilestone, subtasksOf } from "@/lib/goals";
import type { GoalItem, GoalStatus, YearGoal } from "@/lib/habits";

interface Props {
  ready: boolean;
  /** False until migration 018: then goals are just a list, with no status, milestones or subtasks. */
  v2: boolean;
  goals: YearGoal[];
  items: GoalItem[];
  today: string;
  onAddGoal: (title: string, date: string | null) => void;
  onUpdateGoal: (id: string, p: Partial<YearGoal>) => void;
  onDeleteGoal: (g: YearGoal) => void;
  onAddItem: (goalId: string, parentId: string | null, title: string, due: string | null) => void;
  onToggleItem: (i: GoalItem) => void;
  onUpdateItem: (id: string, p: Partial<GoalItem>) => void;
  onDeleteItem: (i: GoalItem) => void;
}

/** Text that turns into an input when tapped. Enter or leaving the box saves; Escape cancels. */
function EditText({ value, onSave, label, className }: { value: string; onSave: (v: string) => void; label: string; className?: string }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(value);
  if (!editing) return <button type="button" className={`gedit ${className ?? ""}`} aria-label={`${label}: ${value}. Tap to edit`} onClick={() => { setText(value); setEditing(true); }}>{value}</button>;
  const finish = (save: boolean) => { setEditing(false); const v = text.trim(); if (save && v && v !== value) onSave(v); };
  return (
    <input className="geditin" autoFocus aria-label={label} maxLength={200} value={text} onChange={(e) => setText(e.target.value)}
      onBlur={() => finish(true)} onKeyDown={(e) => { if (e.key === "Enter") finish(true); else if (e.key === "Escape") finish(false); }} />
  );
}

/** One line to add something: a text box, an optional date, and a button. */
function AddRow({ placeholder, label, withDate, onAdd }: { placeholder: string; label: string; withDate: boolean; onAdd: (title: string, date: string | null) => void }) {
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  return (
    <form className="gadd" onSubmit={(e) => { e.preventDefault(); const t = title.trim(); if (!t) return; onAdd(t, date || null); setTitle(""); setDate(""); }}>
      <input aria-label={label} placeholder={placeholder} maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
      {withDate && <input type="date" aria-label={`${label}: date`} value={date} onChange={(e) => setDate(e.target.value)} />}
      <button className="mini" disabled={!title.trim()}>Add</button>
    </form>
  );
}

export default function GoalsView(p: Props) {
  const { ready, v2, goals, items, today } = p;
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");

  if (!ready) {
    return (
      <section className="stack">
        <h2>Goals</h2>
        <p className="hint bad">To use this, run supabase/migration-016-year-goals.sql in Supabase, then reload.</p>
      </section>
    );
  }

  const count = (s: GoalStatus) => goals.filter((g) => g.status === s).length;

  return (
    <section className="stack">
      <div className="head"><h2>Goals</h2><span className="hint">{count("doing")} in progress · {count("done")} achieved</span></div>
      {!v2 && <p className="hint bad">For status, milestones and subtasks, run supabase/migration-018-goal-milestones.sql in Supabase, then reload.</p>}
      <form className="dtform rptform" onSubmit={(e) => { e.preventDefault(); const t = title.trim(); if (!t) return; p.onAddGoal(t, date || null); setTitle(""); setDate(""); }}>
        <input aria-label="Write a goal" placeholder="Write a goal…" maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
        <label><span className="sr">Achieve it by</span>
          <input type="date" aria-label="Achieve it by (optional)" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <button className="primary" disabled={!title.trim()}>Add goal</button>
      </form>
      {goals.length === 0 && <p className="hint">No goals yet.</p>}
      {goals.map((g) => <GoalCard key={g.id} g={g} {...p} />)}
    </section>
  );
}

function GoalCard({ g, v2, items, today, ...p }: Props & { g: YearGoal }) {
  const [open, setOpen] = useState(true);
  const prog = goalProgress(items, g.id);
  const ms = milestonesOf(items, g.id);
  const next = nextMilestone(items, g.id);
  const left = g.target_date ? diff(today, g.target_date) : null;
  const finished = g.status === "done";

  return (
    <div className={`card glcard st-${g.status}`}>
      <div className="glhead">
        {v2 ? (
          <button type="button" className={`gtick ${finished ? "on" : ""}`} role="checkbox" aria-checked={finished} aria-label={`Goal achieved: ${g.title}`} onClick={() => p.onUpdateGoal(g.id, { done: !finished })}>{finished ? "✓" : ""}</button>
        ) : null}
        <EditText value={g.title} label="Goal" className={`gtitle ${finished ? "struck" : ""}`} onSave={(v) => p.onUpdateGoal(g.id, { title: v })} />
        <button type="button" className="x" aria-label={`Delete goal ${g.title}`} onClick={() => p.onDeleteGoal(g)}>✕</button>
      </div>

      {v2 && (
        <>
          <div className="gmeta">
            <select aria-label={`Status of ${g.title}`} value={g.status} onChange={(e) => p.onUpdateGoal(g.id, { status: e.target.value as GoalStatus })}>
              {STATUSES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
            </select>
            <input type="date" aria-label={`Achieve ${g.title} by`} value={g.target_date ?? ""} onChange={(e) => p.onUpdateGoal(g.id, { target_date: e.target.value || null })} />
            {left !== null && !finished && <span className={`gleft ${left < 0 ? "late" : ""}`}>{left > 0 ? `${left} days left` : left === 0 ? "Due today" : `${-left} days past`}</span>}
          </div>

          {ms.length > 0 ? (
            <>
              <div className="gbar" role="progressbar" aria-valuenow={prog.pct} aria-valuemin={0} aria-valuemax={100} aria-label={`Progress on ${g.title}`}><i style={{ width: `${prog.pct}%` }} /></div>
              <p className="hint">{prog.done} of {prog.total} milestone{prog.total === 1 ? "" : "s"} · {prog.pct}%{next && !finished ? <> · Next: <b>{next.title}</b>{next.due_date ? ` (${monthDay(next.due_date)})` : ""}</> : null}</p>
            </>
          ) : (
            <p className="hint">Add milestones to see your progress. A milestone is a dated checkpoint on the way.</p>
          )}

          <button type="button" className="link gfold" aria-expanded={open} onClick={() => setOpen((v) => !v)}>{open ? "Hide milestones" : `Show milestones (${ms.length})`}</button>

          {open && (
            <div className="gms">
              {ms.map((m) => <Milestone key={m.id} m={m} items={items} today={today} {...p} />)}
              <AddRow placeholder="Add a milestone…" label="New milestone" withDate onAdd={(t, d) => p.onAddItem(g.id, null, t, d)} />
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Milestone({ m, items, today, ...p }: { m: GoalItem; items: GoalItem[]; today: string } & Pick<Props, "onAddItem" | "onToggleItem" | "onUpdateItem" | "onDeleteItem">) {
  const [open, setOpen] = useState(false);
  const subs = subtasksOf(items, m.id);
  const doneSubs = subs.filter((s) => s.done).length;
  const late = isOverdue(m, today);

  return (
    <div className={`gm ${m.done ? "done" : ""}`}>
      <div className="gmrow">
        <button type="button" className={`gtick ${m.done ? "on" : ""}`} role="checkbox" aria-checked={m.done} aria-label={`Milestone done: ${m.title}`} onClick={() => p.onToggleItem(m)}>{m.done ? "✓" : ""}</button>
        <EditText value={m.title} label="Milestone" className={`gtitle ${m.done ? "struck" : ""}`} onSave={(v) => p.onUpdateItem(m.id, { title: v })} />
        <button type="button" className="x" aria-label={`Delete milestone ${m.title}`} onClick={() => p.onDeleteItem(m)}>✕</button>
      </div>
      <div className="gmsub">
        <input type="date" className={late ? "late" : ""} aria-label={`Date for ${m.title}`} value={m.due_date ?? ""} onChange={(e) => p.onUpdateItem(m.id, { due_date: e.target.value || null })} />
        {late && <span className="gleft late">past its date</span>}
        {m.done && m.done_at && <span className="gdonedate">Done {monthDay(m.done_at.slice(0, 10))}</span>}
        <button type="button" className="link" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          {subs.length ? `${doneSubs}/${subs.length} subtasks` : "Add subtasks"} {open ? "▴" : "▾"}
        </button>
      </div>
      {open && (
        <div className="gsubs">
          {subs.map((s) => (
            <div key={s.id} className={`gsub ${s.done ? "done" : ""}`}>
              <button type="button" className={`gtick sm ${s.done ? "on" : ""}`} role="checkbox" aria-checked={s.done} aria-label={`Subtask done: ${s.title}`} onClick={() => p.onToggleItem(s)}>{s.done ? "✓" : ""}</button>
              <EditText value={s.title} label="Subtask" className={`gtitle ${s.done ? "struck" : ""}`} onSave={(v) => p.onUpdateItem(s.id, { title: v })} />
              <button type="button" className="x" aria-label={`Delete subtask ${s.title}`} onClick={() => p.onDeleteItem(s)}>✕</button>
            </div>
          ))}
          <AddRow placeholder="Add a subtask…" label="New subtask" withDate={false} onAdd={(t) => p.onAddItem(m.goal_id, m.id, t, null)} />
        </div>
      )}
    </div>
  );
}
