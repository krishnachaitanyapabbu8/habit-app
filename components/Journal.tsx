"use client";

import { useState } from "react";
import type { DayNote } from "@/lib/habits";

const MOODS = [
  { v: 1, face: "😞", label: "Rough" },
  { v: 2, face: "😕", label: "Low" },
  { v: 3, face: "😐", label: "Okay" },
  { v: 4, face: "🙂", label: "Good" },
  { v: 5, face: "😄", label: "Great" },
];

interface Props {
  date: string;
  entry: DayNote | undefined;
  ready: boolean;
  onSave: (n: DayNote) => void;
}

/** Mood and a short note for one day. Remounted per day via `key`, so local state starts from the saved entry. */
export default function Journal({ entry, ready, onSave }: Props) {
  const [note, setNote] = useState(entry?.note ?? "");
  const mood = entry?.mood ?? null;

  if (!ready) {
    return (
      <section className="stack">
        <h2>Journal</h2>
        <p className="hint">To turn on mood and notes, run <code>supabase/migration-002-day-notes.sql</code> in the Supabase SQL Editor, then reload.</p>
      </section>
    );
  }

  return (
    <section className="stack">
      <h2>How was the day?</h2>
      <div className="card journal">
        <div className="moods" role="radiogroup" aria-label="Mood">
          {MOODS.map((m) => (
            <button key={m.v} type="button" role="radio" aria-checked={mood === m.v} aria-label={m.label} title={m.label} className={mood === m.v ? "on" : ""}
              onClick={() => onSave({ note, mood: mood === m.v ? null : m.v })}>
              {m.face}
            </button>
          ))}
        </div>
        <textarea
          aria-label="Note for the day"
          placeholder="One line: what went well, what to change tomorrow"
          rows={2}
          maxLength={500}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          onBlur={() => { if (note.trim() !== (entry?.note ?? "")) onSave({ note: note.trim(), mood }); }}
        />
      </div>
    </section>
  );
}
