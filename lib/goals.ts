import type { GoalItem, GoalStatus, YearGoal } from "./habits";

export const STATUSES: { key: GoalStatus; label: string }[] = [
  { key: "todo", label: "Not started" },
  { key: "doing", label: "In progress" },
  { key: "done", label: "Achieved" },
  { key: "hold", label: "On hold" },
];

/** Milestones of a goal, soonest date first (undated last), then in the order they were added. */
export function milestonesOf(items: GoalItem[], goalId: string): GoalItem[] {
  return items
    .filter((i) => i.goal_id === goalId && !i.parent_id)
    .sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") || a.position - b.position);
}

export function subtasksOf(items: GoalItem[], milestoneId: string): GoalItem[] {
  return items.filter((i) => i.parent_id === milestoneId).sort((a, b) => a.position - b.position);
}

/**
 * How far along a goal is. Each milestone counts for the same amount. A ticked milestone is complete; one with
 * subtasks counts the share of them that are done, so ticking subtasks moves the bar (19 of 20 is 95%, not 0%).
 */
export function goalProgress(items: GoalItem[], goalId: string): { total: number; done: number; pct: number } {
  const ms = milestonesOf(items, goalId);
  if (!ms.length) return { total: 0, done: 0, pct: 0 };
  let sum = 0;
  for (const m of ms) {
    if (m.done) { sum += 1; continue; }
    const subs = subtasksOf(items, m.id);
    if (subs.length) sum += subs.filter((s) => s.done).length / subs.length;
  }
  return { total: ms.length, done: ms.filter((m) => m.done).length, pct: Math.round((sum / ms.length) * 100) };
}

/** The first milestone not yet done. */
export const nextMilestone = (items: GoalItem[], goalId: string): GoalItem | undefined => milestonesOf(items, goalId).find((m) => !m.done);

export const isOverdue = (i: { due_date: string | null; done: boolean }, today: string): boolean => !i.done && !!i.due_date && i.due_date < today;

/** Status after ticking or unticking the goal itself. */
export function statusAfterTick(done: boolean, items: GoalItem[], goalId: string): GoalStatus {
  if (done) return "done";
  return items.some((i) => i.goal_id === goalId && i.done) ? "doing" : "todo";
}

export const goalIsDone = (g: YearGoal) => g.status === "done";

export type ItemChange = { done: boolean; done_at: string | null };

/**
 * What changes when a milestone or subtask is ticked or unticked. Ticking a milestone ticks its open subtasks;
 * ticking the last open subtask ticks its milestone; unticking a subtask unticks the milestone.
 * Returns every item that changes, including the one tapped.
 */
export function toggleChanges(items: GoalItem[], item: GoalItem, nowIso: string): Map<string, ItemChange> {
  const done = !item.done;
  const stamp = (v: boolean): ItemChange => ({ done: v, done_at: v ? nowIso : null });
  const changes = new Map<string, ItemChange>([[item.id, stamp(done)]]);
  if (!item.parent_id && done) for (const s of subtasksOf(items, item.id)) if (!s.done) changes.set(s.id, stamp(true));
  if (item.parent_id) {
    const parent = items.find((i) => i.id === item.parent_id);
    const allDone = subtasksOf(items, item.parent_id).every((s) => (s.id === item.id ? done : s.done));
    if (parent && parent.done !== allDone) changes.set(parent.id, stamp(allDone));
  }
  return changes;
}
