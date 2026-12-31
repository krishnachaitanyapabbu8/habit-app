"use client";

import { addDays, todayKey } from "@/lib/dates";
import { HEALTH_METRICS, formatAmount, goalDir, targetOn, type Habit, type HabitType } from "@/lib/habits";
import { DragHandle, SortableList } from "./Sortable";

interface Props {
  habits: Habit[];
  onUpdate: (id: string, patch: Partial<Habit>) => void;
  onAdd: () => void;
  onDelete: (h: Habit) => void;
  onReorder: (next: Habit[]) => void;
  onClose: () => void;
  cuesReady: boolean;
  syncReady: boolean;
  dirReady: boolean;
  growReady: boolean;
}

const TYPES: { value: HabitType; label: string }[] = [
  { value: "check", label: "Tick" },
  { value: "369", label: "3-6-9" },
  { value: "levels", label: "Checklist" },
  { value: "number", label: "Number" },
];

export default function EditHabits({ habits, onUpdate, onAdd, onDelete, onReorder, onClose, cuesReady, syncReady, dirReady, growReady }: Props) {
  return (
    <section className="stack">
      <div className="head"><h2>Edit habits</h2><button className="link" onClick={onClose}>Done</button></div>
      <p className="hint">Drag the handle to reorder, from morning to night. Add a cue so each habit follows something you already do. Changes save automatically.</p>
      {!cuesReady && <p className="hint bad">To add cues, run supabase/migration-003-vision-cues.sql in Supabase, then reload.</p>}
      <SortableList
        items={habits}
        onReorder={onReorder}
        render={(h, handle) => (
          <div className="er">
            <DragHandle h={handle} label={`Reorder ${h.name}`} />
            <input
              key={`n-${h.id}-${h.name}`}
              aria-label="Habit name"
              defaultValue={h.name}
              onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== h.name) onUpdate(h.id, { name: v }); else e.target.value = h.name; }}
            />
            <select
              aria-label="Habit type"
              value={h.type}
              onChange={(e) => {
                const type = e.target.value as HabitType;
                const patch: Partial<Habit> = { type };
                if (type === "levels") { patch.levels = h.levels ?? 4; patch.unit = h.unit ?? "L"; }
                if (type === "number") { patch.target = h.target ?? 0; patch.unit = h.unit ?? ""; }
                onUpdate(h.id, patch);
              }}
            >
              {TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
            {h.type === "levels" && (
              <input key={`l-${h.id}-${h.levels}`} type="number" min={1} max={12} aria-label="Checklist steps" defaultValue={h.levels ?? 4}
                onBlur={(e) => { const n = Math.max(1, Math.min(12, Math.round(Number(e.target.value)) || 4)); if (n !== h.levels) onUpdate(h.id, { levels: n }); }} />
            )}
            {h.type === "number" && (
              <input key={`t-${h.id}-${h.target}`} type="number" min={0} step="any" aria-label={goalDir(h) === "max" ? "Target" : "Daily goal"} title={goalDir(h) === "max" ? "Target to get down to, for example 72. Logging your weight each day is the daily tick." : "Daily goal. Leave empty to just log a number."} placeholder={goalDir(h) === "max" ? "Target, e.g. 72" : "Daily goal"} defaultValue={h.target ? h.target : ""}
                onBlur={(e) => { const n = Number(e.target.value) || 0; if (n !== (h.target ?? 0)) onUpdate(h.id, h.grow_pct ? { target: n, grow_from: todayKey() } : { target: n }); }} />
            )}
            {h.type === "number" && growReady && goalDir(h) === "min" && (
              <input
                key={`g-${h.id}-${h.grow_pct}`}
                type="number" min={0} max={20} step="any"
                aria-label="Grow the goal by this percent each day"
                title="1 means 1% better every day: a 5 minute goal becomes 5 min 3 sec tomorrow. Leave empty for a fixed goal."
                placeholder="+% a day"
                defaultValue={h.grow_pct ? h.grow_pct : ""}
                onBlur={(e) => {
                  const n = Math.min(20, Math.max(0, Number(e.target.value) || 0));
                  if (n === (h.grow_pct ?? 0)) return;
                  onUpdate(h.id, n ? { grow_pct: n, grow_from: h.grow_from ?? todayKey() } : { grow_pct: null, grow_from: null });
                }}
              />
            )}
            {h.type === "number" && growReady && h.grow_pct && h.target ? (
              <p className="hint growline">
                Starts at {formatAmount(h.target, h.unit)}, +{h.grow_pct}% each day{h.grow_to ? `, up to ${formatAmount(h.grow_to, h.unit)}` : ""}. Day 30: {formatAmount(targetOn(h, addDays(h.grow_from ?? todayKey(), 30)), h.unit)}. Day 70: {formatAmount(targetOn(h, addDays(h.grow_from ?? todayKey(), 70)), h.unit)}. Today: {formatAmount(targetOn(h, todayKey()), h.unit)}.
              </p>
            ) : null}
            {h.type === "number" && dirReady && (
              <select aria-label="Goal direction" value={goalDir(h)} onChange={(e) => onUpdate(h.id, { goal_dir: e.target.value as "min" | "max" })}>
                <option value="min">Daily goal</option>
                <option value="max">Target (down to)</option>
              </select>
            )}
            {(h.type === "levels" || h.type === "number") && (
              <input key={`u-${h.id}-${h.unit}`} aria-label="Unit" placeholder="unit" defaultValue={h.unit ?? ""}
                onBlur={(e) => { const v = e.target.value.trim(); if (v !== (h.unit ?? "")) onUpdate(h.id, { unit: v || null }); }} />
            )}
            <button className="x" aria-label={`Delete ${h.name}`} onClick={() => onDelete(h)}>✕</button>
            {syncReady && h.type === "number" && (
              <select aria-label={`Fill ${h.name} from Apple Health`} value={h.health_key ?? ""} onChange={(e) => onUpdate(h.id, { health_key: e.target.value || null })}>
                <option value="">Manual entry</option>
                {HEALTH_METRICS.map((m) => <option key={m.key} value={m.key}>Health: {m.label}</option>)}
              </select>
            )}
            {cuesReady && (
              <input
                key={`c-${h.id}-${h.cue ?? ""}`}
                className="cuein"
                aria-label={`Cue for ${h.name}`}
                placeholder="Stack it: After I… (e.g. wake up, finish breakfast)"
                defaultValue={h.cue ?? ""}
                maxLength={80}
                onBlur={(e) => { const v = e.target.value.trim(); if (v !== (h.cue ?? "")) onUpdate(h.id, { cue: v || null }); }}
              />
            )}
          </div>
        )}
      />
      <button className="mini" onClick={onAdd}>Add habit</button>
    </section>
  );
}
