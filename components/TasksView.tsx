"use client";

import { useState } from "react";
import { diff, shortLabel } from "@/lib/dates";
import type { Task } from "@/lib/habits";
import { DragHandle, SortableList } from "./Sortable";

interface Props {
  tasks: Task[];
  today: string;
  onAdd: (title: string, due: string | null) => void;
  onToggle: (t: Task) => void;
  onUpdate: (id: string, patch: Partial<Task>) => void;
  onDelete: (t: Task) => void;
  onReorder: (openNext: Task[]) => void;
}

export default function TasksView({ tasks, today, onAdd, onToggle, onUpdate, onDelete, onReorder }: Props) {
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

  return (
    <section className="stack">
      <form className="addtask" onSubmit={submit}>
        <input aria-label="New task" placeholder="Add a task" value={title} onChange={(e) => setTitle(e.target.value)} />
        <input type="date" aria-label="Due date (optional)" value={due} onChange={(e) => setDue(e.target.value)} />
        <button className="primary" disabled={!title.trim()}>Add</button>
      </form>

      <div className="head"><h2>To do</h2><span className="hint">{open.length} open</span></div>
      {open.length === 0 && <p className="hint">Nothing open. Add a task above.</p>}
      <SortableList
        items={open}
        onReorder={onReorder}
        render={(t, handle) => {
          const overdue = t.due_date !== null && diff(today, t.due_date) < 0;
          return (
            <div className="task">
              <DragHandle h={handle} label={`Reorder ${t.title}`} />
              <button className="dot" role="checkbox" aria-checked={false} aria-label={`Complete ${t.title}`} onClick={() => onToggle(t)} />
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
