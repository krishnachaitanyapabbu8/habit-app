import { addDays, diff } from "./dates";

export type HabitType = "check" | "369" | "levels" | "number";

export interface Habit {
  id: string;
  name: string;
  type: HabitType;
  levels: number | null;
  unit: string | null;
  target: number | null;
  /** Habit-stacking cue, e.g. "After I wake up". Optional; absent until migration 003 is run. */
  cue?: string | null;
  /** Apple Health metric this habit is filled from (see HEALTH_METRICS), set by the iPhone Shortcut. */
  health_key?: string | null;
  /** Day the habit was added (YYYY-MM-DD). Days before it are not counted as missed. */
  created?: string;
  /** "min": reach at least the goal. "max": stay at or below it. Null means guess from the name and unit. */
  goal_dir?: "min" | "max" | null;
  /** Percent the daily goal grows each day (1 = 1% better every day). Null or 0 means a fixed goal. */
  grow_pct?: number | null;
  /** Day the goal equals `target`; it grows from here. */
  grow_from?: string | null;
  /** Ceiling for a growing goal: it stops rising once it reaches this. Null means it keeps growing. */
  grow_to?: number | null;
  /** The yearly goal this habit was added for (see YearGoal). */
  goal_id?: string | null;
  position: number;
}

/** A yearly goal; the Atomic Habits plan for it is generated from the title (see lib/atomic.ts). */
export interface YearGoal {
  id: string;
  title: string;
  /** When you want to have achieved it (YYYY-MM-DD). */
  target_date: string | null;
  /** Plan type chosen automatically from the title; the user can switch it. */
  category: string | null;
  done: boolean;
  /** Plan written by the AI (stored as JSON, always read through sanitizeAiPlan); null means use the quick plan. */
  ai_plan?: unknown;
  /** What the person told the AI about their starting point, kept so a rewrite starts from it. */
  ai_notes?: string | null;
  position: number;
}

export type Priority = "low" | "med" | "high";

export interface Task {
  id: string;
  title: string;
  due_date: string | null;
  done: boolean;
  /** Urgency flag. Null/undefined means none set; absent until migration 010 is run. */
  priority?: Priority | null;
  position: number;
}

/** Cycle order for the priority button, and the rank used to sort by urgency (higher first). */
export const PRIORITIES: { key: Priority; label: string }[] = [
  { key: "high", label: "High" },
  { key: "med", label: "Medium" },
  { key: "low", label: "Low" },
];

export function priorityRank(p: Priority | null | undefined): number {
  return p ? PRIORITIES.findIndex((x) => x.key === p) : PRIORITIES.length;
}

/** none -> high -> med -> low -> none */
export function nextPriority(p: Priority | null | undefined): Priority | null {
  if (!p) return "high";
  const i = PRIORITIES.findIndex((x) => x.key === p);
  return i < PRIORITIES.length - 1 ? PRIORITIES[i + 1].key : null;
}

export interface Settings {
  challenge_start: string;
  wedding_date: string;
  vision: string;
  identity: string;
  goals: string[];
  /** Secret that lets the iPhone Shortcut write health numbers. Null until generated. */
  sync_token: string | null;
  /** What the countdown is for, e.g. "Wedding" or "your exam". Null means the original wedding wording. */
  goal_label: string | null;
  /** Streaks only count days from this date on ("fresh start"). Null means all history counts. */
  streak_from: string | null;
}

/** A goal in the day-tracker calendar: a date range you fill in, with each day strikeable as it passes. */
export interface CalendarGoal {
  id: string;
  label: string;
  from_date: string;
  to_date: string;
  /** When true, days before today are struck off automatically instead of needing a tap. */
  auto_strike: boolean;
  position: number;
}

/** A logged value: true (ticked), a number, an object of ticked parts, or "skip" (rest day, neither done nor missed). */
export type LogValue = true | number | Record<string, number> | "skip";

export interface DayNote {
  note: string;
  mood: number | null;
}
export type Notes = Record<string, DayNote>;
/** logs[date][habitId] = value */
export type Logs = Record<string, Record<string, LogValue>>;

export const SESSIONS_369 = [
  { key: "m", big: "3×", label: "Morning" },
  { key: "a", big: "6×", label: "Afternoon" },
  { key: "e", big: "9×", label: "Evening" },
] as const;

/** Weight-like goals (kg, lb) are a target to get down to; everything else is a daily amount to reach. */
export function goalDir(h: Habit): "min" | "max" {
  if (h.goal_dir) return h.goal_dir;
  return /^(kg|lb|lbs)$/i.test((h.unit ?? "").trim()) || /weight|waist|body ?fat/i.test(h.name) ? "max" : "min";
}

/** The first number ever logged for a habit, used as the starting point for "down to" targets. */
export function firstValue(h: Habit, logs: Logs): number | null {
  for (const k of Object.keys(logs).sort()) {
    const v = logs[k]?.[h.id];
    if (typeof v === "number" && v > 0) return v;
  }
  return null;
}

export const isSkip = (v: LogValue | undefined): boolean => v === "skip";

export function levelCount(h: Habit, v: LogValue | undefined): number {
  const L = h.levels ?? 4;
  if (v === true) return L;
  if (!v || typeof v !== "object") return 0;
  let c = 0;
  for (let i = 1; i <= L; i++) if (v[String(i)]) c++;
  return c;
}

export function sessionCount(v: LogValue | undefined): number {
  if (v === true) return 3;
  if (!v || typeof v !== "object") return 0;
  return SESSIONS_369.filter((s) => v[s.key]).length;
}

/**
 * The goal for a day. With a growth rate it compounds daily from `grow_from`:
 * 5 min at 1% a day is 5.05 min (5 min 3 sec) the next day. Rounded to 2 decimals so what you read is what is checked.
 */
export function targetOn(h: Habit, date?: string): number {
  const base = h.target ?? 0;
  if (!base || !h.grow_pct || !h.grow_from || !date || date <= h.grow_from) return base;
  const grown = Math.round(base * Math.pow(1 + h.grow_pct / 100, diff(h.grow_from, date)) * 100) / 100;
  return h.grow_to && h.grow_to > base ? Math.min(grown, h.grow_to) : grown;
}

/** Human wording for an amount: minutes become "5 min 3 sec", everything else keeps its unit. */
export function isMinutes(unit: string | null): boolean {
  return /^(min|mins|minute|minutes)$/i.test((unit ?? "").trim());
}

/** 5.05 minutes -> "5:03" */
export function toClock(n: number): string {
  const total = Math.round(n * 60);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

/** "5:03" -> 5.05, "5.5" -> 5.5; NaN when it can't be read. */
export function fromClock(t: string): number {
  const m = t.trim().match(/^(\d+):(\d{1,2})$/);
  if (m) return Math.round((Number(m[1]) + Number(m[2]) / 60) * 10000) / 10000;
  return Number(t);
}

export function formatAmount(n: number, unit: string | null): string {
  const u = (unit ?? "").trim();
  if (isMinutes(unit)) {
    const total = Math.round(n * 60);
    const m = Math.floor(total / 60), s = total % 60;
    return m && s ? `${m} min ${s} sec` : m ? `${m} min` : `${s} sec`;
  }
  return `${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}${u ? ` ${u}` : ""}`;
}

export function isDone(h: Habit, v: LogValue | undefined, date?: string): boolean {
  if (v === undefined || v === null || v === "skip") return false;
  switch (h.type) {
    case "check": return !!v;
    case "369": return sessionCount(v) === 3;
    case "levels": return levelCount(h, v) >= (h.levels ?? 4);
    case "number":
      // Lower-is-better goals (weight) are a target to reach over time, so logging a value is the daily tick.
      if (typeof v !== "number") return false;
      return goalDir(h) === "max" || !h.target ? v > 0 : v >= targetOn(h, date);
  }
}

/**
 * Forgiving streak: skipped days are neutral and a single missed day is forgiven
 * ("never miss twice"). Two missed days in a row end the streak. An unfinished today never breaks it.
 */
export function streak(h: Habit, logs: Logs, today: string, from?: string | null): number {
  let k = today;
  const t = logs[k]?.[h.id];
  if (!isDone(h, t, k) && !isSkip(t)) k = addDays(k, -1);
  let n = 0, misses = 0;
  for (let i = 0; i < 1000; i++, k = addDays(k, -1)) {
    if (from && k < from) break;
    const v = logs[k]?.[h.id];
    if (isDone(h, v, k)) { n++; misses = 0; }
    else if (isSkip(v)) continue;
    else if (++misses >= 2) break;
  }
  return n;
}

/** Longest streak ever, using the same rules as `streak`. */
export function bestStreak(h: Habit, logs: Logs, today: string, from?: string | null): number {
  const first = Object.keys(logs).filter((d) => logs[d]?.[h.id] !== undefined && (!from || d >= from)).sort()[0];
  if (!first) return 0;
  let cur = 0, best = 0, misses = 0;
  for (let k = first; k <= today; k = addDays(k, 1)) {
    const v = logs[k]?.[h.id];
    if (isDone(h, v, k)) { cur++; misses = 0; if (cur > best) best = cur; }
    else if (isSkip(v) || k === today) continue;
    else if (++misses >= 2) cur = 0;
  }
  return best;
}

export const HEALTH_METRICS = [
  { key: "steps", label: "Steps", habit: { name: "Steps", unit: "steps", target: 12000 } },
  { key: "active_kcal", label: "Active calories", habit: { name: "Active calories", unit: "kcal", target: 500 } },
  { key: "weight", label: "Weight", habit: { name: "Weight", unit: "kg", target: 0 } },
  { key: "sleep_hours", label: "Sleep (hours)", habit: { name: "Sleep", unit: "hours", target: 7 } },
  { key: "workout_min", label: "Workout minutes", habit: { name: "Workout", unit: "min", target: 30 } },
  { key: "distance_km", label: "Distance (km)", habit: { name: "Distance", unit: "km", target: 5 } },
  { key: "calories_in", label: "Calories eaten", habit: { name: "Calories eaten", unit: "kcal", target: 0 } },
] as const;

export type NewHabit = Omit<Habit, "id" | "position">;
const tick = (name: string): NewHabit => ({ name, type: "check", levels: null, unit: null, target: null });

/** Starting list for a new account. People can rename, reorder or delete any of it. */
export const STARTER_HABITS: NewHabit[] = [
  tick("Wake up early"),
  tick("Exercise"),
  tick("Meditation"),
  { name: "Steps", type: "number", levels: null, unit: "steps", target: 10000 },
  { name: "Water", type: "levels", levels: 4, unit: "L", target: null },
  tick("Healthy eating"),
  tick("Reading"),
  tick("Learning"),
  tick("Sleep on time"),
];
