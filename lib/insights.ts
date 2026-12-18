import { addDays, diff, dowIndex } from "./dates";
import { isDone, isSkip, type Habit, type Logs } from "./habits";

export interface Rate { done: number; possible: number; pct: number }

const rate = (done: number, possible: number): Rate => ({ done, possible, pct: possible ? Math.round((done / possible) * 100) : 0 });

/** Inclusive list of day keys from `from` to `to`. */
export function daysBetween(from: string, to: string): string[] {
  const n = Math.max(0, diff(from, to));
  return Array.from({ length: n + 1 }, (_, i) => addDays(from, i));
}

/** Completion across habits and days. Skipped days are left out of the denominator. */
export function overall(habits: Habit[], logs: Logs, days: string[]): Rate {
  let done = 0, possible = 0;
  for (const k of days) for (const h of habits) {
    const v = logs[k]?.[h.id];
    if (isSkip(v)) continue;
    possible++;
    if (isDone(h, v, k)) done++;
  }
  return rate(done, possible);
}

export function perHabit(habits: Habit[], logs: Logs, days: string[]): { habit: Habit; rate: Rate }[] {
  return habits.map((habit) => ({ habit, rate: overall([habit], logs, days) }));
}

/** Per-day completion, for the heatmap. pct is null when every habit was skipped. */
export function perDay(habits: Habit[], logs: Logs, days: string[]): { day: string; rate: Rate }[] {
  return days.map((day) => ({ day, rate: overall(habits, logs, [day]) }));
}

/** Completion by weekday, Monday first. */
export function byWeekday(habits: Habit[], logs: Logs, days: string[]): Rate[] {
  return Array.from({ length: 7 }, (_, w) => overall(habits, logs, days.filter((k) => dowIndex(k) === w)));
}

/** Number of days where every non-skipped habit was done. */
export function perfectDays(habits: Habit[], logs: Logs, days: string[]): number {
  return days.filter((k) => {
    const r = overall(habits, logs, [k]);
    return r.possible > 0 && r.done === r.possible;
  }).length;
}

/** Calendar weeks (Monday start), newest last, each with its completion rate. */
export function weekly(habits: Habit[], logs: Logs, today: string, count: number): { start: string; rate: Rate }[] {
  const monday = addDays(today, -dowIndex(today));
  return Array.from({ length: count }, (_, i) => {
    const start = addDays(monday, -7 * (count - 1 - i));
    const days = daysBetween(start, addDays(start, 6)).filter((k) => k <= today);
    return { start, rate: overall(habits, logs, days) };
  });
}

export const TARGET_PCT = 85;

export interface WeekScore {
  /** Completion so far this week (Mon to today). */
  pct: number;
  done: number;
  /** Ticks still needed this week to reach the target; 0 once reached. */
  needed: number;
  /** False when even finishing everything from today on cannot reach the target. */
  reachable: boolean;
  /** Last full week's completion, or null when it has no data. */
  last: number | null;
  daysLeft: number;
}

/** The 12 Week Year weekly score: tactics done divided by tactics planned, target 85%. */
export function weekScore(habits: Habit[], logs: Logs, today: string): WeekScore {
  const monday = addDays(today, -dowIndex(today));
  const week = daysBetween(monday, addDays(monday, 6));
  const sofar = week.filter((k) => k <= today);
  const r = overall(habits, logs, sofar);

  let planned = 0, slots = 0;
  for (const k of week) for (const h of habits) {
    const v = logs[k]?.[h.id];
    if (isSkip(v)) continue;
    planned++;
    if (k >= today && !isDone(h, v, k)) slots++;
  }
  const needed = Math.max(0, Math.ceil((TARGET_PCT / 100) * planned) - r.done);
  const lastWeek = overall(habits, logs, daysBetween(addDays(monday, -7), addDays(monday, -1)));
  return { pct: r.pct, done: r.done, needed, reachable: needed <= slots, last: lastWeek.possible ? lastWeek.pct : null, daysLeft: 6 - dowIndex(today) };
}
