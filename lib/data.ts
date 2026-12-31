import { sb } from "./supabase";
import { dateKey } from "./dates";
import type { Reminder } from "./repeat";
import { STARTER_HABITS, type CalendarGoal, type Habit, type Logs, type LogValue, type Notes, type Settings, type Task, type YearGoal, type GoalItem, type GoalStatus } from "./habits";

export interface AppData {
  habits: Habit[];
  tasks: Task[];
  logs: Logs;
  settings: Settings;
  notes: Notes;
  /** False until supabase/migration-002-day-notes.sql has been run. */
  notesReady: boolean;
  /** False until supabase/migration-003-vision-cues.sql has been run. */
  extrasReady: boolean;
  /** False until supabase/migration-004-health-sync.sql has been run. */
  syncReady: boolean;
  /** False until supabase/migration-005-goal-label.sql has been run. */
  labelReady: boolean;
  /** True for a brand-new account that has not been through onboarding yet. */
  needsSetup: boolean;
  /** False until supabase/migration-009-fresh-start.sql has been run. */
  freshReady: boolean;
  /** False until supabase/migration-008-daily-growth.sql has been run. */
  growReady: boolean;
  /** False until supabase/migration-007-goal-direction.sql has been run. */
  dirReady: boolean;
  /** Display name from the profiles table; null until set. */
  name: string | null;
  /** False until supabase/migration-006-profiles.sql has been run. */
  profileReady: boolean;
  /** False until supabase/migration-010-task-priority.sql has been run. */
  taskPriorityReady: boolean;
  /** False until supabase/migration-012-calendar-goals.sql has been run. */
  calendarReady: boolean;
  /** False until supabase/migration-013-auto-strike.sql has been run. */
  autoStrikeReady: boolean;
  /** Goals in the day-tracker calendar, each with its own date range. */
  calendarGoals: CalendarGoal[];
  /** calendarStrikes[goalId][date] = struck off. */
  calendarStrikes: Record<string, Record<string, true>>;
  /** False until supabase/migration-014-repeat-reminders.sql has been run. */
  repeatReady: boolean;
  /** Repeating reminders such as "change aligner every 15 days". */
  repeats: Reminder[];
  /** False until supabase/migration-015-auto-whatsapp.sql has been run. */
  autoReady: boolean;
  /** WhatsApp reminder settings; null until saved. */
  whatsapp: WhatsApp | null;
  /** False until supabase/migration-016-year-goals.sql has been run. */
  goalsReady: boolean;
  /** Goals you have written. */
  yearGoals: YearGoal[];
  /** Milestones and subtasks of those goals. */
  goalItems: GoalItem[];
  /** False until supabase/migration-018-goal-milestones.sql has been run (status, milestones, subtasks). */
  goalsV2Ready: boolean;
}

export interface WhatsApp { phone: string; apikey: string; on: boolean }

const DEFAULT_DATES = { challenge_start: "2026-12-14", wedding_date: "2027-02-24" };
const DEFAULT_SETTINGS: Settings = { ...DEFAULT_DATES, vision: "", identity: "", goals: [], sync_token: null, goal_label: null, streak_from: null };

function fail(e: { message: string } | null) {
  if (e) throw new Error(e.message);
}

/** Tasks with priority when migration 010 has run; falls back to the plain select otherwise. */
async function fetchTasks(): Promise<{ tasks: Task[]; ready: boolean }> {
  const t = await sb().from("tasks").select("id, title, due_date, done, priority, position").order("position");
  if (!t.error) return { tasks: (t.data ?? []) as Task[], ready: true };
  const fallback = await sb().from("tasks").select("id, title, due_date, done, position").order("position");
  fail(fallback.error);
  return { tasks: (fallback.data ?? []).map((r) => ({ ...r, priority: null })) as Task[], ready: false };
}

/** Calendar goals and their struck-off days; not ready until migration 012 has been run. */
async function fetchCalendar(): Promise<{ goals: CalendarGoal[]; strikes: Record<string, Record<string, true>>; ready: boolean; autoStrikeReady: boolean }> {
  let goals: CalendarGoal[];
  let autoStrikeReady = true;
  const g = await sb().from("calendar_goals").select("id, label, from_date, to_date, auto_strike, position").order("position");
  if (!g.error) {
    goals = (g.data ?? []) as CalendarGoal[];
  } else {
    // auto_strike column not added yet (migration 013 not run): fall back to a plain select.
    const plain = await sb().from("calendar_goals").select("id, label, from_date, to_date, position").order("position");
    if (plain.error) return { goals: [], strikes: {}, ready: false, autoStrikeReady: false };
    goals = (plain.data ?? []).map((r) => ({ ...r, auto_strike: false })) as CalendarGoal[];
    autoStrikeReady = false;
  }
  const s = await sb().from("calendar_strikes").select("goal_id, log_date");
  if (s.error) return { goals, strikes: {}, ready: false, autoStrikeReady };
  const strikes: Record<string, Record<string, true>> = {};
  for (const r of s.data ?? []) (strikes[r.goal_id] ??= {})[r.log_date] = true;
  return { goals, strikes, ready: true, autoStrikeReady };
}

const REPEAT_COLS = "id, label, next_date, every_days, total, done_count, last_done, position";

/** Repeat reminders and WhatsApp settings; not ready until migration 014 (and 015 for the extras) has been run. */
async function fetchRepeats(): Promise<{ repeats: Reminder[]; ready: boolean; autoReady: boolean; whatsapp: WhatsApp | null }> {
  let autoReady = true;
  let rows: Record<string, unknown>[];
  const full = await sb().from("repeat_reminders").select(`${REPEAT_COLS}, auto_advance`).order("position");
  if (!full.error) {
    rows = full.data ?? [];
  } else {
    autoReady = false; // migration 015 not run: fall back to the plain columns
    const plain = await sb().from("repeat_reminders").select(REPEAT_COLS).order("position");
    if (plain.error) return { repeats: [], ready: false, autoReady: false, whatsapp: null };
    rows = plain.data ?? [];
  }
  const repeats = rows.map((x) => ({ ...x, auto_advance: autoReady && !!x.auto_advance })) as unknown as Reminder[];
  let whatsapp: WhatsApp | null = null;
  if (autoReady) {
    const n = await sb().from("notify_settings").select("whatsapp_phone, whatsapp_apikey, whatsapp_on").maybeSingle();
    if (!n.error && n.data) whatsapp = { phone: n.data.whatsapp_phone ?? "", apikey: n.data.whatsapp_apikey ?? "", on: !!n.data.whatsapp_on };
  }
  return { repeats, ready: true, autoReady, whatsapp };
}

/** Goals, their milestones and subtasks. Goals need migration 016; status, milestones and subtasks need 018. */
async function fetchYearGoals(): Promise<{ goals: YearGoal[]; items: GoalItem[]; ready: boolean; v2: boolean }> {
  const full = await sb().from("year_goals").select("id, title, target_date, category, done, status, position").order("position");
  if (!full.error) {
    const it = await sb().from("goal_items").select("id, goal_id, parent_id, title, due_date, done, done_at, position").order("position");
    return { goals: (full.data ?? []) as YearGoal[], items: it.error ? [] : ((it.data ?? []) as GoalItem[]), ready: true, v2: !it.error };
  }
  const plain = await sb().from("year_goals").select("id, title, target_date, category, done, position").order("position"); // migration 018 not run
  if (plain.error) return { goals: [], items: [], ready: false, v2: false };
  const goals = (plain.data ?? []).map((r) => ({ ...r, status: (r.done ? "done" : "todo") as GoalStatus })) as YearGoal[];
  return { goals, items: [], ready: true, v2: false };
}

async function fetchLogs(): Promise<Logs> {
  const logs: Logs = {};
  const page = 1000;
  for (let from = 0; ; from += page) {
    const { data, error } = await sb()
      .from("habit_logs")
      .select("habit_id, log_date, value")
      .order("log_date", { ascending: false })
      .range(from, from + page - 1);
    fail(error);
    for (const r of data ?? []) (logs[r.log_date] ??= {})[r.habit_id] = r.value as LogValue;
    if (!data || data.length < page) break;
  }
  return logs;
}

export interface SetupInput { challenge_start: string; wedding_date: string; goal_label: string; starter: boolean; name: string }

/** Onboarding: create the settings row (the lock against double setup) and, if asked, the starter habits. */
export async function completeSetup(o: SetupInput): Promise<void> {
  if (o.name) await saveName(o.name).catch(() => {}); // profile is optional; never block setup on it
  const row = { challenge_start: o.challenge_start, wedding_date: o.wedding_date };
  let { error } = await sb().from("settings").insert({ ...row, goal_label: o.goal_label });
  if (error && error.code !== "23505") ({ error } = await sb().from("settings").insert(row)); // goal_label column not added yet
  if (error) {
    if (error.code === "23505") return; // another tab finished setup first
    throw new Error(error.message);
  }
  if (!o.starter) return;
  try {
    const rows = STARTER_HABITS.map((h, i) => ({ ...h, position: i }));
    fail((await sb().from("habits").insert(rows)).error);
  } catch (e) {
    // Roll back so the next load shows onboarding again instead of leaving an empty account.
    await sb().from("habits").delete().not("id", "is", null);
    await sb().from("settings").delete().not("user_id", "is", null);
    throw e;
  }
}

export async function loadAll(): Promise<AppData> {
  const s = sb();
  const st = await s.from("settings").select("*").maybeSingle();
  fail(st.error);
  if (!st.data) {
    return {
      habits: [], tasks: [], logs: {}, notes: {}, settings: DEFAULT_SETTINGS,
      notesReady: true, extrasReady: true, syncReady: true, labelReady: true, needsSetup: true, dirReady: true, growReady: true, freshReady: true, name: null, profileReady: true, taskPriorityReady: true, calendarReady: true, autoStrikeReady: true, calendarGoals: [], calendarStrikes: {}, repeatReady: true, repeats: [], autoReady: true, whatsapp: null, goalsReady: true, yearGoals: [], goalItems: [], goalsV2Ready: true,
    };
  }
  const [h, tRes, logs, nt, pr, cal, rep, yg] = await Promise.all([
    s.from("habits").select("*").order("position"),
    fetchTasks(),
    fetchLogs(),
    s.from("day_notes").select("log_date, note, mood"),
    s.from("profiles").select("display_name").maybeSingle(),
    fetchCalendar(),
    fetchRepeats(),
    fetchYearGoals(),
  ]);
  fail(h.error);
  const notes: Notes = {};
  for (const r of nt.error ? [] : nt.data ?? []) notes[r.log_date] = { note: r.note ?? "", mood: r.mood ?? null };
  return {
    habits: (h.data ?? []).map((r) => ({
      id: r.id, name: r.name, type: r.type, levels: r.levels, unit: r.unit, target: r.target, position: r.position, cue: r.cue ?? null, health_key: r.health_key ?? null, created: r.created_at ? dateKey(r.created_at) : undefined, goal_dir: r.goal_dir ?? null, grow_pct: r.grow_pct != null ? Number(r.grow_pct) : null, grow_from: r.grow_from ?? null, grow_to: r.grow_to != null ? Number(r.grow_to) : null,
    })) as Habit[],
    tasks: tRes.tasks,
    logs,
    settings: {
      challenge_start: st.data.challenge_start ?? DEFAULT_DATES.challenge_start,
      wedding_date: st.data.wedding_date ?? DEFAULT_DATES.wedding_date,
      vision: st.data.vision ?? "",
      identity: st.data.identity ?? "",
      goals: Array.isArray(st.data.goals) ? (st.data.goals as string[]) : [],
      sync_token: st.data.sync_token ?? null,
      goal_label: st.data.goal_label ?? null,
      streak_from: st.data.streak_from ?? null,
    },
    extrasReady: "vision" in st.data,
    syncReady: "sync_token" in st.data,
    labelReady: "goal_label" in st.data,
    freshReady: "streak_from" in st.data,
    needsSetup: false,
    growReady: !!h.data?.length && "grow_pct" in h.data[0],
    dirReady: !!h.data?.length && "goal_dir" in h.data[0],
    name: pr.error ? null : pr.data?.display_name ?? null,
    profileReady: !pr.error,
    notes,
    notesReady: !nt.error,
    taskPriorityReady: tRes.ready,
    calendarReady: cal.ready,
    autoStrikeReady: cal.autoStrikeReady,
    calendarGoals: cal.goals,
    calendarStrikes: cal.strikes,
    repeatReady: rep.ready,
    repeats: rep.repeats,
    autoReady: rep.autoReady,
    whatsapp: rep.whatsapp,
    goalsReady: yg.ready,
    yearGoals: yg.goals,
    goalItems: yg.items,
    goalsV2Ready: yg.v2,
  };
}

export async function saveName(name: string): Promise<void> {
  const { data } = await sb().auth.getSession();
  const user = data.session?.user;
  if (!user) throw new Error("Not signed in");
  fail((await sb().from("profiles").upsert({ id: user.id, email: user.email, display_name: name || null }, { onConflict: "id" })).error);
}

export async function saveLog(habitId: string, date: string, value: LogValue | null): Promise<void> {
  if (value === null) {
    fail((await sb().from("habit_logs").delete().eq("habit_id", habitId).eq("log_date", date)).error);
  } else {
    fail((await sb().from("habit_logs").upsert({ habit_id: habitId, log_date: date, value }, { onConflict: "habit_id,log_date" })).error);
  }
}

/**
 * Start over: deletes every habit log and journal note, moves the challenge start to `start` (today or a later
 * day), restarts growing goals from it, and, when `start` is still in the future, makes streaks ignore anything
 * before it. Habits, tasks, goals, the goal date, the vision and profile are kept. Only the signed-in user's rows
 * are touched (row-level security).
 */
export async function resetProgress(start: string, today: string): Promise<void> {
  const s = sb();
  fail((await s.from("habit_logs").delete().not("habit_id", "is", null)).error);
  await s.from("day_notes").delete().not("log_date", "is", null); // table may not exist yet; nothing to clear then
  const { data } = await s.auth.getSession();
  const uid = data.session?.user.id;
  if (!uid) throw new Error("Not signed in");
  const streak_from = start > today ? start : null;
  let { error } = await s.from("settings").update({ challenge_start: start, streak_from }).eq("user_id", uid);
  if (error) ({ error } = await s.from("settings").update({ challenge_start: start }).eq("user_id", uid)); // streak_from column not added yet
  fail(error);
  await s.from("habits").update({ grow_from: start }).not("grow_pct", "is", null); // no-op / ignored when columns are missing
}

export async function addHabit(h: Omit<Habit, "id">): Promise<Habit> {
  const { data, error } = await sb().from("habits").insert(h).select("*").single();
  fail(error);
  return { ...(data as Habit), cue: data?.cue ?? null, health_key: data?.health_key ?? null };
}
export async function updateHabit(id: string, patch: Partial<Habit>): Promise<void> {
  fail((await sb().from("habits").update(patch).eq("id", id)).error);
}
export async function deleteHabit(id: string): Promise<void> {
  fail((await sb().from("habits").delete().eq("id", id)).error);
}

export async function addYearGoal(g: { title: string; target_date: string | null; position: number }): Promise<YearGoal> {
  const cols = "id, title, target_date, category, done, status, position";
  const r = await sb().from("year_goals").insert(g).select(cols).single();
  if (!r.error) return r.data as YearGoal;
  const retry = await sb().from("year_goals").insert(g).select("id, title, target_date, category, done, position").single(); // status column not added yet
  fail(retry.error);
  return { ...(retry.data as object), status: "todo" } as YearGoal;
}
export async function updateYearGoal(id: string, patch: Partial<YearGoal>): Promise<void> {
  fail((await sb().from("year_goals").update(patch).eq("id", id)).error);
}
export async function deleteYearGoal(id: string): Promise<void> {
  fail((await sb().from("year_goals").delete().eq("id", id)).error);
}

export async function addGoalItem(i: { goal_id: string; parent_id: string | null; title: string; due_date: string | null; position: number }): Promise<GoalItem> {
  const { data, error } = await sb().from("goal_items").insert(i).select("id, goal_id, parent_id, title, due_date, done, done_at, position").single();
  fail(error);
  return data as GoalItem;
}
export async function updateGoalItem(id: string, patch: Partial<GoalItem>): Promise<void> {
  fail((await sb().from("goal_items").update(patch).eq("id", id)).error);
}
/** A milestone's subtasks go with it (the database cascades). */
export async function deleteGoalItem(id: string): Promise<void> {
  fail((await sb().from("goal_items").delete().eq("id", id)).error);
}

export async function addTask(t: { title: string; due_date: string | null; position: number }): Promise<Task> {
  const { data, error } = await sb().from("tasks").insert(t).select("id, title, due_date, done, position").single();
  fail(error);
  return data as Task;
}
export async function updateTask(id: string, patch: Partial<Task> & { done_at?: string | null }): Promise<void> {
  fail((await sb().from("tasks").update(patch).eq("id", id)).error);
}
export async function deleteTask(id: string): Promise<void> {
  fail((await sb().from("tasks").delete().eq("id", id)).error);
}

/** Persist a new order: every row in `ordered` gets position = its index. */
export async function savePositions(table: "habits" | "tasks" | "calendar_goals", ordered: { id: string }[]): Promise<void> {
  const results = await Promise.all(ordered.map((r, i) => sb().from(table).update({ position: i }).eq("id", r.id)));
  for (const r of results) fail(r.error);
}

export async function saveNote(date: string, n: { note: string; mood: number | null }): Promise<void> {
  if (!n.note && n.mood === null) {
    fail((await sb().from("day_notes").delete().eq("log_date", date)).error);
  } else {
    fail((await sb().from("day_notes").upsert({ log_date: date, note: n.note, mood: n.mood }, { onConflict: "user_id,log_date" })).error);
  }
}

export async function addGoal(g: { label: string; from_date: string; to_date: string; position: number }): Promise<CalendarGoal> {
  const r = await sb().from("calendar_goals").insert(g).select("id, label, from_date, to_date, auto_strike, position").single();
  if (!r.error) return r.data as CalendarGoal;
  const retry = await sb().from("calendar_goals").insert(g).select("id, label, from_date, to_date, position").single(); // auto_strike column not added yet
  fail(retry.error);
  return { ...(retry.data as object), auto_strike: false } as CalendarGoal;
}
export async function updateGoal(id: string, patch: Partial<CalendarGoal>): Promise<void> {
  fail((await sb().from("calendar_goals").update(patch).eq("id", id)).error);
}
export async function deleteGoal(id: string): Promise<void> {
  fail((await sb().from("calendar_goals").delete().eq("id", id)).error);
}

export async function addRepeat(r: Omit<Reminder, "id" | "done_count" | "last_done">): Promise<Reminder> {
  const res = await sb().from("repeat_reminders").insert(r).select(`${REPEAT_COLS}, auto_advance`).single();
  if (res.error) {
    const { auto_advance: _drop, ...plain } = r; // migration 015 not run yet
    void _drop;
    const retry = await sb().from("repeat_reminders").insert(plain).select(REPEAT_COLS).single();
    fail(retry.error);
    return { ...(retry.data as object), auto_advance: false } as Reminder;
  }
  return res.data as Reminder;
}

export async function saveWhatsApp(w: WhatsApp): Promise<void> {
  const { data } = await sb().auth.getSession();
  const uid = data.session?.user.id;
  if (!uid) throw new Error("Not signed in");
  fail((await sb().from("notify_settings").upsert({ user_id: uid, whatsapp_phone: w.phone.trim(), whatsapp_apikey: w.apikey.trim(), whatsapp_on: w.on }, { onConflict: "user_id" })).error);
}

/** Asks the database to send one test WhatsApp to the saved number. */
export async function sendTestWhatsApp(): Promise<void> {
  fail((await sb().rpc("send_test_whatsapp")).error);
}
export async function updateRepeat(id: string, patch: Partial<Reminder>): Promise<void> {
  fail((await sb().from("repeat_reminders").update(patch).eq("id", id)).error);
}
export async function deleteRepeat(id: string): Promise<void> {
  fail((await sb().from("repeat_reminders").delete().eq("id", id)).error);
}

/** Strike a day in one calendar goal on or off. */
export async function toggleStrike(goalId: string, date: string, on: boolean): Promise<void> {
  if (on) {
    fail((await sb().from("calendar_strikes").upsert({ goal_id: goalId, log_date: date }, { onConflict: "user_id,goal_id,log_date" })).error);
  } else {
    fail((await sb().from("calendar_strikes").delete().eq("goal_id", goalId).eq("log_date", date)).error);
  }
}

/** Strike off several days in one goal at once (the auto-strike catch-up sweep). */
export async function strikeDays(goalId: string, dates: string[]): Promise<void> {
  if (!dates.length) return;
  const rows = dates.map((log_date) => ({ goal_id: goalId, log_date }));
  fail((await sb().from("calendar_strikes").upsert(rows, { onConflict: "user_id,goal_id,log_date" })).error);
}

export async function updateSettings(patch: Partial<Settings>): Promise<void> {
  const { data } = await sb().auth.getSession();
  const uid = data.session?.user.id;
  if (!uid) throw new Error("Not signed in");
  fail((await sb().from("settings").update(patch).eq("user_id", uid)).error);
}

const csvCell = (v: unknown) => {
  const t = typeof v === "string" ? v : JSON.stringify(v ?? "");
  return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};

/** All history as CSV: one row per habit per logged day, then one row per journal entry. */
export function toCsv(d: AppData): string {
  const name = new Map(d.habits.map((h) => [h.id, h.name]));
  const rows: unknown[][] = [["date", "habit", "value", "note", "mood"]];
  for (const date of Object.keys(d.logs).sort())
    for (const [id, v] of Object.entries(d.logs[date])) rows.push([date, name.get(id) ?? id, v === true ? "done" : v, "", ""]);
  for (const date of Object.keys(d.notes).sort()) rows.push([date, "(journal)", "", d.notes[date].note, d.notes[date].mood ?? ""]);
  return rows.map((r) => r.map(csvCell).join(",")).join("\n");
}
