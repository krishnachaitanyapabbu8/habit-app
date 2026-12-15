import { addDays } from "./dates";

export type HabitType = "check" | "369" | "levels" | "number";

/** A named workout and its exercises, e.g. Upper. */
export interface Workout { name: string; items: string[] }
/** Rotation of workouts, in order. Today's pick is stored in the day's log; "skip" means a rest day. */
export interface Plan { workouts: Workout[] }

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
  /** When set, this tick habit becomes a workout: tick each exercise for the day to complete it. */
  plan?: Plan | null;
  position: number;
}

export interface Task {
  id: string;
  title: string;
  due_date: string | null;
  done: boolean;
  position: number;
}

export interface Settings {
  challenge_start: string;
  wedding_date: string;
  vision: string;
  identity: string;
  goals: string[];
  /** Secret that lets the iPhone Shortcut write health numbers. Null until generated. */
  sync_token: string | null;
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

export function workouts(h: Habit): Workout[] {
  const w = h.plan?.workouts;
  return Array.isArray(w) ? w.map((x) => ({ name: (x.name ?? "").trim() || "Workout", items: (x.items ?? []).map((i) => i.trim()).filter(Boolean) })) : [];
}

/** The workout picked for a day (stored as w = index + 1), if it still exists in the plan. */
export function chosenWorkout(h: Habit, v: LogValue | undefined): { index: number; workout: Workout } | null {
  if (!v || typeof v !== "object") return null;
  const index = (v.w ?? 0) - 1;
  const workout = workouts(h)[index];
  return workout ? { index, workout } : null;
}

/** The workout that follows the most recent one you picked. Rest days do not move the rotation. */
export function nextWorkout(h: Habit, logs: Logs, date: string): number {
  const n = workouts(h).length;
  if (!n) return 0;
  let k = addDays(date, -1);
  for (let i = 0; i < 60; i++, k = addDays(k, -1)) {
    const v = logs[k]?.[h.id];
    if (v && typeof v === "object" && (v.w ?? 0) > 0) return v.w % n;
  }
  return 0;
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

export function isDone(h: Habit, v: LogValue | undefined): boolean {
  if (v === undefined || v === null || v === "skip") return false;
  if (h.plan && typeof v === "object") {
    const n = v.n ?? 0;
    const ticked = Object.keys(v).filter((k) => k !== "n" && k !== "w" && v[k]).length;
    return n > 0 && ticked >= n;
  }
  switch (h.type) {
    case "check": return !!v;
    case "369": return sessionCount(v) === 3;
    case "levels": return levelCount(h, v) >= (h.levels ?? 4);
    case "number": return typeof v === "number" && (h.target ? v >= h.target : v > 0);
  }
}

/**
 * Forgiving streak: skipped days are neutral and a single missed day is forgiven
 * ("never miss twice"). Two missed days in a row end the streak. An unfinished today never breaks it.
 */
export function streak(h: Habit, logs: Logs, today: string): number {
  let k = today;
  const t = logs[k]?.[h.id];
  if (!isDone(h, t) && !isSkip(t)) k = addDays(k, -1);
  let n = 0, misses = 0;
  for (let i = 0; i < 1000; i++, k = addDays(k, -1)) {
    const v = logs[k]?.[h.id];
    if (isDone(h, v)) { n++; misses = 0; }
    else if (isSkip(v)) continue;
    else if (++misses >= 2) break;
  }
  return n;
}

/** Longest streak ever, using the same rules as `streak`. */
export function bestStreak(h: Habit, logs: Logs, today: string): number {
  const first = Object.keys(logs).filter((d) => logs[d]?.[h.id] !== undefined).sort()[0];
  if (!first) return 0;
  let cur = 0, best = 0, misses = 0;
  for (let k = first; k <= today; k = addDays(k, 1)) {
    const v = logs[k]?.[h.id];
    if (isDone(h, v)) { cur++; misses = 0; if (cur > best) best = cur; }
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

export const DEFAULT_HABITS: Omit<Habit, "id" | "position">[] = [
  { name: "Wake up at 6:30 AM", type: "check", levels: null, unit: null, target: null },
  { name: "Meditation", type: "check", levels: null, unit: null, target: null },
  { name: "Affirmations", type: "369", levels: null, unit: null, target: null },
  { name: "Visualization", type: "check", levels: null, unit: null, target: null },
  { name: "Gym", type: "check", levels: null, unit: null, target: null },
  { name: "12k-15k Steps", type: "check", levels: null, unit: null, target: null },
  { name: "Weight", type: "number", levels: null, unit: "kg", target: 0 },
  { name: "Supplements", type: "check", levels: null, unit: null, target: null },
  { name: "4L Water", type: "levels", levels: 4, unit: "L", target: null },
  { name: "Skin Care", type: "check", levels: null, unit: null, target: null },
  { name: "Hair Care", type: "check", levels: null, unit: null, target: null },
  { name: "0 Sugar/0 Junk", type: "check", levels: null, unit: null, target: null },
  { name: "No PMO", type: "check", levels: null, unit: null, target: null },
  { name: "Learning", type: "check", levels: null, unit: null, target: null },
  { name: "Reading", type: "check", levels: null, unit: null, target: null },
];
