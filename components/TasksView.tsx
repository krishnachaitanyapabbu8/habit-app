"use client";

import { useState } from "react";
import { diff, shortLabel } from "@/lib/dates";
import { nextPriority, priorityRank, type Priority, type Task } from "@/lib/habits";
import Icon from "./Icons";
import { DragHandle, SortableList } from "./Sortable";

interface Props {
  tasks: Task[];
  today: string;
  onAdd: (title: string, due: string | null) => void;
  onToggle: (t: Task) => void;
  onUpdate: (id: string, patch: Partial<Task>) => void;
  onDelete: (t: Task) => void;
  onReorder: (openNext: Task[]) => void;
  taskPriorityReady: boolean;
}

const PRIORITY_LABEL: Record<Priority, string> = { high: "High priority", med: "Medium priority", low: "Low priority" };

export default function TasksView({ tasks, today, onAdd, onToggle, onUpdate, onDelete, onReorder, taskPriorityReady }: Props) {
  const [title, setTitle] = useState("");
  const [due, setDue] = useState("");
  const open = tasks.filter((t) => !t.done);
  const done = tasks.filter((t) => t.done);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const t = title.trim();
    if (!t) return;
    onAdd(t, due || null);
    setTitle("");
    setDue("");
  }

  /** Stable sort by urgency (high first, then med, low, none); ties keep their current order. */
  function sortByPriority() {
    const next = open.map((t, i) => ({ t, i })).sort((a, b) => priorityRank(a.t.priority) - priorityRank(b.t.priority) || a.i - b.i).map((x) => x.t);
    onReorder(next);
  }

  return (
    <section className="stack">
      <form className="addtask" onSubmit={submit}>
        <input aria-label="New task" placeholder="Add a task" value={title} onChange={(e) => setTitle(e.target.value)} />
        <input type="date" aria-label="Due date (optional)" value={due} onChange={(e) => setDue(e.target.value)} />
        <button className="primary" disabled={!title.trim()}>Add</button>
      </form>
      {!taskPriorityReady && <p className="hint bad">To flag task priority, run supabase/migration-010-task-priority.sql in Supabase, then reload.</p>}

      <div className="head">
        <h2>To do</h2>
        <span className="hint" style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {open.length} open
          {taskPriorityReady && open.length > 1 && <button className="link" onClick={sortByPriority}>Sort by priority</button>}
        </span>
      </div>
      {open.length === 0 && <p className="hint">Nothing open. Add a task above.</p>}
      <SortableList
        items={open}
        onReorder={onReorder}
        render={(t, handle) => {
          const overdue = t.due_date !== null && diff(today, t.due_date) < 0;
          return (
            <div className={`task${t.priority ? ` prio-${t.priority}` : ""}`}>
              <DragHandle h={handle} label={`Reorder ${t.title}`} />
              <button className="dot" role="checkbox" aria-checked={false} aria-label={`Complete ${t.title}`} onClick={() => onToggle(t)} />
              {taskPriorityReady && (
                <button
                  className={`prioflag${t.priority ? ` on-${t.priority}` : ""}`}
                  aria-label={t.priority ? `${PRIORITY_LABEL[t.priority]}. Click to change.` : "No priority. Click to set."}
                  title={t.priority ? PRIORITY_LABEL[t.priority] : "Set priority"}
                  onClick={() => onUpdate(t.id, { priority: nextPriority(t.priority) })}
                >
                  <Icon name="flag" size={16} />
                </button>
              )}
              <input
                key={`${t.id}-${t.title}`}
                className="ttitle"
                aria-label="Task title"
                defaultValue={t.title}
                onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== t.title) onUpdate(t.id, { title: v }); else e.target.value = t.title; }}
                onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
              />
              <label className={`due${overdue ? " late" : ""}`}>
                <span className="sr">Due date</span>
                <input type="date" value={t.due_date ?? ""} onChange={(e) => onUpdate(t.id, { due_date: e.target.value || null })} />
                {t.due_date && <small>{overdue ? "Overdue · " : ""}{shortLabel(t.due_date)}</small>}
              </label>
              <button className="x" aria-label={`Delete ${t.title}`} onClick={() => onDelete(t)}>✕</button>
            </div>
          );
        }}
      />

      {done.length > 0 && (
        <details className="doneBox">
          <summary>Completed ({done.length})</summary>
          <div className="stack">
            {done.map((t) => (
              <div className="task finished" key={t.id}>
                <button className="dot on" role="checkbox" aria-checked={true} aria-label={`Reopen ${t.title}`} onClick={() => onToggle(t)}>✓</button>
                <span className="ttitle">{t.title}</span>
                <button className="x" aria-label={`Delete ${t.title}`} onClick={() => onDelete(t)}>✕</button>
              </div>
            ))}
          </div>
        </details>
      )}
    </section>
  );
}
