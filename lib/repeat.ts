import { addDays, diff } from "./dates";

/** A reminder that comes back every N days, e.g. changing an aligner. */
export interface Reminder {
  id: string;
  label: string;
  /** The next date it is due. Moves forward from the day you mark it done. */
  next_date: string;
  every_days: number;
  /** Stop after this many times; null means it repeats forever. */
  total: number | null;
  done_count: number;
  last_done: string | null;
  /** When true, each due date that passes counts as done and the next one is scheduled automatically. */
  auto_advance: boolean;
  position: number;
}

export const isFinished = (r: Reminder): boolean => r.total !== null && r.done_count >= r.total;

/** Days until it is due: negative when overdue, 0 when due today. */
export const daysUntil = (r: Reminder, today: string): number => diff(today, r.next_date);

export const isDue = (r: Reminder, today: string): boolean => !isFinished(r) && daysUntil(r, today) <= 0;

/** The next `n` due dates if you keep to the schedule, stopping when the total is reached. */
export function upcoming(r: Reminder, n: number): string[] {
  if (isFinished(r)) return [];
  const left = r.total === null ? n : Math.min(n, r.total - r.done_count);
  return Array.from({ length: left }, (_, i) => addDays(r.next_date, i * r.every_days));
}

/** What changes when you mark it done on `today`: the next date counts from today, not from the old date. */
export function markDone(r: Reminder, today: string): Pick<Reminder, "done_count" | "last_done" | "next_date"> {
  return { done_count: r.done_count + 1, last_done: today, next_date: addDays(today, r.every_days) };
}

/** One short phrase for the card, e.g. "Due today", "In 4 days", "2 days overdue". */
export function whenText(r: Reminder, today: string): string {
  if (isFinished(r)) return "All done";
  const d = daysUntil(r, today);
  if (d === 0) return "Due today";
  if (d === 1) return "Tomorrow";
  if (d > 1) return `In ${d} days`;
  return `${-d} day${d === -1 ? "" : "s"} overdue`;
}

/**
 * For an auto-advance reminder whose due date has gone by: count each passed due date as done and move
 * to the next one. Returns null when nothing needs to change. Mirrors run_repeat_reminders() in the database.
 */
export function autoAdvance(r: Reminder, today: string): Pick<Reminder, "done_count" | "last_done" | "next_date"> | null {
  if (!r.auto_advance || isFinished(r) || r.next_date >= today) return null;
  let steps = Math.floor(diff(r.next_date, addDays(today, -1)) / r.every_days) + 1;
  if (r.total !== null) steps = Math.min(steps, r.total - r.done_count);
  return {
    done_count: r.done_count + steps,
    last_done: addDays(r.next_date, (steps - 1) * r.every_days),
    next_date: addDays(r.next_date, steps * r.every_days),
  };
}
