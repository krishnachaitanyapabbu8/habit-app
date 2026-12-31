"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { addDays, daysInRange, longLabel, monthDay, todayKey } from "@/lib/dates";
import { autoAdvance, isDue, markDone, upcoming, type Reminder } from "@/lib/repeat";
import { loadAll, saveLog, saveName, saveNote, updateSettings, resetProgress, toCsv, addHabit, updateHabit, deleteHabit, addTask, updateTask, deleteTask, addGoal, updateGoal, deleteGoal, savePositions, toggleStrike, strikeDays, addRepeat, updateRepeat, deleteRepeat, addYearGoal, updateYearGoal, deleteYearGoal, addGoalItem, updateGoalItem, deleteGoalItem, saveWhatsApp, sendTestWhatsApp, type WhatsApp, type AppData } from "@/lib/data";
import { HEALTH_METRICS, isDone, isSkip, streak, type CalendarGoal, type Habit, type LogValue, type Settings, type Task, type YearGoal, type GoalItem } from "@/lib/habits";
import { goalProgress, statusAfterTick, toggleChanges } from "@/lib/goals";
import { loadPrefs, notify, savePrefs, type ReminderPrefs } from "@/lib/reminders";
import HabitsView from "./HabitsView";
import EditHabits from "./EditHabits";
import TasksView from "./TasksView";
import GoalsView from "./GoalsView";
import InsightsView from "./InsightsView";
import SettingsView from "./SettingsView";
import VisionCard from "./VisionCard";
import DayTracker from "./DayTracker";
import RepeatReminders, { RepeatBanner } from "./RepeatReminders";
import Icon, { type IconName } from "./Icons";
import ThemeToggle from "./ThemeToggle";
import Toast from "./Toast";
import Logo from "./Logo";
import Onboarding from "./Onboarding";

const MILESTONES = [3, 7, 14, 21, 30, 45, 60, 75, 100];
const TABS: { id: "habits" | "goals" | "insights" | "tasks" | "calendar" | "settings"; label: string; icon: IconName }[] = [
  { id: "habits", label: "Habits", icon: "habits" },
  { id: "goals", label: "Goals", icon: "goals" },
  { id: "insights", label: "Insights", icon: "insights" },
  { id: "tasks", label: "Tasks", icon: "tasks" },
  { id: "calendar", label: "Calendar", icon: "calendar" },
  { id: "settings", label: "Settings", icon: "settings" },
];

type Tab = "habits" | "goals" | "insights" | "tasks" | "calendar" | "settings";

const message = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong");

export default function Tracker({ onSignOut }: { onSignOut: () => void }) {
  const [data, setData] = useState<AppData | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("habits");
  const [editing, setEditing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [today, setToday] = useState(todayKey());
  const [sel, setSel] = useState(todayKey());
  const started = useRef(false);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const dataRef = useRef<AppData | null>(null);
  dataRef.current = data;
  const todayRef = useRef(today);
  todayRef.current = today;
  const prefsRef = useRef<ReminderPrefs | null>(null);

  const reload = useCallback(async () => {
    try { setData(await loadAll()); } catch (e) { setErr(message(e)); }
  }, []);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    reload();
  }, [reload]);

  // Roll the date over at midnight IST while the tab stays open.
  useEffect(() => {
    const id = setInterval(() => {
      const k = todayKey();
      setToday((prev) => {
        if (prev !== k) setSel((s) => (s === prev ? k : s));
        return k;
      });
    }, 60_000);
    return () => clearInterval(id);
  }, []);

  // Local reminder: once per day after the chosen time, if any habit is still unfinished.
  useEffect(() => {
    prefsRef.current = loadPrefs();
    const id = setInterval(() => {
      const prefs = prefsRef.current;
      const d = dataRef.current;
      if (!prefs?.on || !d) return;
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      const day = todayRef.current;
      if (hhmm < prefs.time || prefs.lastSent === day) return;
      const open = d.habits.filter((h) => { const v = d.logs[day]?.[h.id]; return !isDone(h, v, day) && !isSkip(v); });
      prefs.lastSent = day;
      savePrefs(prefs);
      if (open.length) notify("Daily Arc", `${open.length} habit${open.length === 1 ? "" : "s"} still open today. Don't miss twice.`);
    }, 30_000);
    return () => clearInterval(id);
  }, []);

  /** Writes run one after another so rapid taps land in order. A failure reloads the truth from the database. */
  const run = useCallback((fn: () => Promise<void>) => {
    queue.current = queue.current.then(fn).catch((e) => { setErr(message(e)); reload(); });
  }, [reload]);

  const patch = (fn: (d: AppData) => AppData) => setData((d) => (d ? fn(d) : d));

  /* ---------- journal, settings, export ---------- */
  const onNote = (date: string, n: { note: string; mood: number | null }) => {
    patch((d) => {
      const notes = { ...d.notes };
      if (!n.note && n.mood === null) delete notes[date]; else notes[date] = n;
      return { ...d, notes };
    });
    run(() => saveNote(date, n));
  };

  const onUpdateSettings = (p: Partial<Settings>) => {
    patch((d) => ({ ...d, settings: { ...d.settings, ...p } }));
    run(() => updateSettings(p));
  };

  /* ---------- calendar ---------- */
  const onToggleStrike = (goalId: string, date: string, on: boolean) => {
    patch((d) => {
      const forGoal = { ...(d.calendarStrikes[goalId] ?? {}) };
      if (on) forGoal[date] = true; else delete forGoal[date];
      return { ...d, calendarStrikes: { ...d.calendarStrikes, [goalId]: forGoal } };
    });
    run(() => toggleStrike(goalId, date, on));
  };

  const onAddGoal = (g: { label: string; from_date: string; to_date: string }) => {
    run(async () => {
      const position = (dataRef.current?.calendarGoals.reduce((m, x) => Math.max(m, x.position), -1) ?? -1) + 1;
      const goal = await addGoal({ ...g, position });
      patch((d) => ({ ...d, calendarGoals: [...d.calendarGoals, goal] }));
    });
  };

  const onUpdateGoal = (id: string, p: Partial<CalendarGoal>) => {
    patch((d) => ({ ...d, calendarGoals: d.calendarGoals.map((g) => (g.id === id ? { ...g, ...p } : g)) }));
    run(() => updateGoal(id, p));
  };

  const onDeleteGoal = (g: CalendarGoal) => {
    if (!window.confirm(`Delete "${g.label || "this goal"}" and its struck-off days?`)) return;
    patch((d) => ({ ...d, calendarGoals: d.calendarGoals.filter((x) => x.id !== g.id) }));
    run(() => deleteGoal(g.id));
  };

  const onReorderGoals = (next: CalendarGoal[]) => {
    const withPos = next.map((g, i) => ({ ...g, position: i }));
    patch((d) => ({ ...d, calendarGoals: withPos }));
    run(() => savePositions("calendar_goals", withPos));
  };

  /* ---------- goals, milestones, subtasks ---------- */
  const onAddYearGoal = (title: string, target_date: string | null) => {
    run(async () => {
      const position = (dataRef.current?.yearGoals.reduce((m, x) => Math.max(m, x.position), -1) ?? -1) + 1;
      const created = await addYearGoal({ title, target_date, position });
      patch((d) => ({ ...d, yearGoals: [...d.yearGoals, created] }));
    });
  };
  const onUpdateYearGoal = (id: string, p: Partial<YearGoal>) => {
    const next = p.status !== undefined ? { ...p, done: p.status === "done" } : p.done !== undefined ? { ...p, status: statusAfterTick(p.done, dataRef.current?.goalItems ?? [], id) } : p;
    patch((d) => ({ ...d, yearGoals: d.yearGoals.map((g) => (g.id === id ? { ...g, ...next } : g)) }));
    run(() => updateYearGoal(id, next));
  };
  const onDeleteYearGoal = (g: YearGoal) => {
    if (!window.confirm(`Delete the goal "${g.title}" and its milestones?`)) return;
    patch((d) => ({ ...d, yearGoals: d.yearGoals.filter((x) => x.id !== g.id), goalItems: d.goalItems.filter((i) => i.goal_id !== g.id) }));
    run(() => deleteYearGoal(g.id));
  };

  const onAddGoalItem = (goalId: string, parentId: string | null, title: string, due: string | null) => {
    run(async () => {
      const items = dataRef.current?.goalItems ?? [];
      const position = items.filter((i) => i.goal_id === goalId && i.parent_id === parentId).reduce((m, i) => Math.max(m, i.position), -1) + 1;
      const created = await addGoalItem({ goal_id: goalId, parent_id: parentId, title, due_date: due, position });
      patch((d) => ({ ...d, goalItems: [...d.goalItems.map((i) => (i.id === parentId ? { ...i, done: false, done_at: null } : i)), created] }));
      const parent = items.find((i) => i.id === parentId);
      if (parent?.done) await updateGoalItem(parent.id, { done: false, done_at: null }); // a new subtask means the milestone is not finished
    });
  };
  const onUpdateGoalItem = (id: string, p: Partial<GoalItem>) => {
    patch((d) => ({ ...d, goalItems: d.goalItems.map((i) => (i.id === id ? { ...i, ...p } : i)) }));
    run(() => updateGoalItem(id, p));
  };
  const onDeleteGoalItem = (item: GoalItem) => {
    const subs = (dataRef.current?.goalItems ?? []).filter((i) => i.parent_id === item.id).length;
    if (subs && !window.confirm(`Delete "${item.title}" and its ${subs} subtask${subs === 1 ? "" : "s"}?`)) return;
    patch((d) => ({ ...d, goalItems: d.goalItems.filter((i) => i.id !== item.id && i.parent_id !== item.id) }));
    run(() => deleteGoalItem(item.id));
  };
  /**
   * Ticks a milestone or subtask. Keeps the two levels consistent: ticking a milestone ticks its subtasks, ticking
   * the last open subtask ticks its milestone, and unticking a subtask unticks the milestone. The first tick on a
   * goal that has not started moves it to "In progress".
   */
  const onToggleGoalItem = (item: GoalItem) => {
    const d = dataRef.current;
    if (!d) return;
    const done = !item.done;
    const changes = toggleChanges(d.goalItems, item, new Date().toISOString());
    const next = d.goalItems.map((i) => (changes.has(i.id) ? { ...i, ...changes.get(i.id) } : i));
    patch((x) => ({ ...x, goalItems: next }));
    run(async () => { for (const [id, c] of changes) await updateGoalItem(id, c); });

    const goal = d.yearGoals.find((g) => g.id === item.goal_id);
    if (goal && done && goal.status === "todo") onUpdateYearGoal(goal.id, { status: "doing" });
    const milestoneNowDone = [...changes].find(([id, c]) => c.done && next.find((i) => i.id === id && !i.parent_id));
    if (goal && milestoneNowDone) {
      const m = next.find((i) => i.id === milestoneNowDone[0])!;
      const all = goalProgress(next, goal.id).pct === 100;
      setToast(all ? `Every milestone of "${goal.title}" is done. Tick the goal when you are ready.` : `Milestone done: ${m.title}`);
    }
  };

  /* ---------- repeat reminders ---------- */
  const onAddRepeat = (r: { label: string; next_date: string; every_days: number; total: number | null; auto_advance: boolean }) => {
    run(async () => {
      const position = (dataRef.current?.repeats.reduce((m, x) => Math.max(m, x.position), -1) ?? -1) + 1;
      const created = await addRepeat({ ...r, position });
      patch((d) => ({ ...d, repeats: [...d.repeats, created] }));
    });
  };
  const onUpdateRepeat = (id: string, p: Partial<Reminder>) => {
    patch((d) => ({ ...d, repeats: d.repeats.map((r) => (r.id === id ? { ...r, ...p } : r)) }));
    run(() => updateRepeat(id, p));
  };
  const onDeleteRepeat = (r: Reminder) => {
    if (!window.confirm(`Delete the reminder "${r.label || "Reminder"}"?`)) return;
    patch((d) => ({ ...d, repeats: d.repeats.filter((x) => x.id !== r.id) }));
    run(() => deleteRepeat(r.id));
  };
  const onDoneRepeat = (r: Reminder) => {
    const p = markDone(r, today);
    onUpdateRepeat(r.id, p);
    const finished = r.total !== null && p.done_count >= r.total;
    setToast(finished ? `${r.label || "Reminder"}: that was the last one. Well done!` : `${r.label || "Reminder"} done. Next: ${monthDay(p.next_date)}.`);
  };
  const onSnoozeRepeat = (r: Reminder) => onUpdateRepeat(r.id, { next_date: addDays(r.next_date < today ? today : r.next_date, 1) });

  // Auto-advance: once a due date has passed, count it as done and schedule the next one. The database job does the
  // same each morning; both compute the same values from the same starting point, so they never disagree.
  useEffect(() => {
    if (!data?.repeatReady) return;
    for (const r of data.repeats) {
      const p = autoAdvance(r, today);
      if (!p) continue;
      patch((d) => ({ ...d, repeats: d.repeats.map((x) => (x.id === r.id ? { ...x, ...p } : x)) }));
      run(() => updateRepeat(r.id, p));
    }
  }, [data?.repeats, data?.repeatReady, today]);

  const onSaveWhatsApp = (w: WhatsApp) => {
    patch((d) => ({ ...d, whatsapp: w }));
    run(() => saveWhatsApp(w));
  };
  const onTestWhatsApp = () => {
    run(async () => {
      await sendTestWhatsApp();
      setToast("Test sent. It can take a minute to arrive on WhatsApp.");
    });
  };

  // A browser notification once a day per due reminder, while the app is open.
  useEffect(() => {
    if (!data?.repeatReady) return;
    for (const r of data.repeats) {
      if (!isDue(r, today)) continue;
      const key = `repeat-notified:${r.id}:${today}`;
      try {
        if (localStorage.getItem(key)) continue;
        localStorage.setItem(key, "1");
      } catch { /* storage blocked: skip the notification rather than repeat it */ continue; }
      notify("Daily Arc", `${r.label || "Reminder"} is due today.`);
    }
  }, [data?.repeats, data?.repeatReady, today]);

  // Dates to mark on the calendar grids: the next few due dates of every reminder.
  const reminderDates: Record<string, string> = {};
  for (const r of data?.repeats ?? []) for (const k of upcoming(r, 12)) reminderDates[k] ??= r.label || "Reminder";

  // Auto-strike: for any goal with it turned on, strike off days before today that aren't struck yet.
  // Re-runs whenever data or the date changes; harmless once caught up, since it's a no-op when nothing is missing.
  useEffect(() => {
    if (!data) return;
    for (const g of data.calendarGoals) {
      if (!g.auto_strike) continue;
      const goalId = g.id;
      const missing = daysInRange(g.from_date, g.to_date).filter((k) => k < today && !data.calendarStrikes[goalId]?.[k]);
      if (!missing.length) continue;
      patch((d) => {
        const forGoal = { ...(d.calendarStrikes[goalId] ?? {}) };
        for (const k of missing) forGoal[k] = true;
        return { ...d, calendarStrikes: { ...d.calendarStrikes, [goalId]: forGoal } };
      });
      run(() => strikeDays(goalId, missing));
    }
  }, [data, today]);

  const onResetAll = (start: string) => {
    run(async () => {
      await resetProgress(start, today);
      await reload();
      setSel(today);
      setToast(start > today ? `Reset. Everything starts on ${longLabel(start)}.` : "Fresh start: everything begins today.");
    });
  };

  const onUpdateName = (name: string) => {
    patch((d) => ({ ...d, name: name || null }));
    run(() => saveName(name));
  };

  const onGenerateToken = () => {
    const bytes = crypto.getRandomValues(new Uint8Array(24));
    const sync_token = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    onUpdateSettings({ sync_token });
  };

  /** Create the standard fitness habits, or link existing ones, so each Health metric has a habit to fill. */
  const onAddFitness = () => {
    run(async () => {
      for (const m of HEALTH_METRICS) {
        const d = dataRef.current;
        if (!d || d.habits.some((h) => h.health_key === m.key)) continue;
        const same = d.habits.find((h) => h.type === "number" && h.name.toLowerCase() === m.habit.name.toLowerCase());
        if (same) {
          await updateHabit(same.id, { health_key: m.key });
          patch((x) => ({ ...x, habits: x.habits.map((h) => (h.id === same.id ? { ...h, health_key: m.key } : h)) }));
          continue;
        }
        const position = d.habits.reduce((mx, h) => Math.max(mx, h.position), -1) + 1;
        const h = await addHabit({ ...m.habit, type: "number", levels: null, position, cue: null, health_key: m.key });
        patch((x) => ({ ...x, habits: [...x.habits, h] }));
      }
    });
  };

  const onExport = () => {
    if (!data) return;
    const url = URL.createObjectURL(new Blob([toCsv(data)], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `habits-${today}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  /* ---------- habits ---------- */
  const onLog = (h: Habit, date: string, v: LogValue | null) => {
    const cur = dataRef.current;
    if (cur && v !== null && v !== "skip") {
      try { navigator.vibrate?.(8); } catch { /* not supported */ }
      if (date === today) {
        const nextLogs = { ...cur.logs, [date]: { ...(cur.logs[date] ?? {}), [h.id]: v } };
        const sf = cur.settings.streak_from;
        const after = streak(h, nextLogs, today, sf);

        if (after > streak(h, cur.logs, today, sf) && MILESTONES.includes(after)) setToast(`🔥 ${after}-day streak: ${h.name}`);
      }
    }
    patch((d) => {
      const day = { ...(d.logs[date] ?? {}) };
      if (v === null) delete day[h.id]; else day[h.id] = v;
      return { ...d, logs: { ...d.logs, [date]: day } };
    });
    run(() => saveLog(h.id, date, v));
  };

  const onUpdateHabit = (id: string, p: Partial<Habit>) => {
    patch((d) => ({ ...d, habits: d.habits.map((h) => (h.id === id ? { ...h, ...p } : h)) }));
    run(() => updateHabit(id, p));
  };

  const onReorderHabits = (next: Habit[]) => {
    const withPos = next.map((h, i) => ({ ...h, position: i }));
    patch((d) => ({ ...d, habits: withPos }));
    run(() => savePositions("habits", withPos));
  };

  const onAddHabit = () => {
    run(async () => {
      const position = (dataRef.current?.habits.reduce((m, h) => Math.max(m, h.position), -1) ?? -1) + 1;
      const h = await addHabit({ name: "New habit", type: "check", levels: null, unit: null, target: null, position });
      patch((d) => ({ ...d, habits: [...d.habits, h] }));
    });
  };

  const onDeleteHabit = (h: Habit) => {
    if (!window.confirm(`Delete "${h.name}" and all its history?`)) return;
    patch((d) => ({ ...d, habits: d.habits.filter((x) => x.id !== h.id) }));
    run(() => deleteHabit(h.id));
  };

  /* ---------- tasks ---------- */
  const nextPosition = (tasks: Task[]) => tasks.reduce((m, t) => Math.max(m, t.position), -1) + 1;

  const onAddTask = (title: string, due: string | null) => {
    run(async () => {
      const t = await addTask({ title, due_date: due, position: nextPosition(dataRef.current?.tasks ?? []) });
      patch((d) => ({ ...d, tasks: [...d.tasks, t] }));
    });
  };

  const onToggleTask = (t: Task) => {
    const done = !t.done;
    const position = done ? t.position : nextPosition(data?.tasks ?? []);
    patch((d) => ({ ...d, tasks: d.tasks.map((x) => (x.id === t.id ? { ...x, done, position } : x)) }));
    run(() => updateTask(t.id, { done, position, done_at: done ? new Date().toISOString() : null }));
  };

  const onUpdateTask = (id: string, p: Partial<Task>) => {
    patch((d) => ({ ...d, tasks: d.tasks.map((x) => (x.id === id ? { ...x, ...p } : x)) }));
    run(() => updateTask(id, p));
  };

  const onDeleteTask = (t: Task) => {
    patch((d) => ({ ...d, tasks: d.tasks.filter((x) => x.id !== t.id) }));
    run(() => deleteTask(t.id));
  };

  const onReorderTasks = (openNext: Task[]) => {
    const withPos = openNext.map((t, i) => ({ ...t, position: i }));
    patch((d) => ({ ...d, tasks: [...withPos, ...d.tasks.filter((t) => t.done)] }));
    run(() => savePositions("tasks", withPos));
  };

  return (
    <main className="app">
      <header className="top">
        <div className="brand"><Logo size={32} /><h1>Daily Arc</h1></div>
        <div className="topbtns">
          <ThemeToggle />
          <button className="link" onClick={onSignOut}>Sign out</button>
        </div>
      </header>

      {err && (
        <div className="err" role="alert">
          <span>{err}</span>
          <button className="link" onClick={() => setErr(null)}>Dismiss</button>
        </div>
      )}

      {!data ? (
        err ? <p className="hint">Could not load your data.</p> : (
          <div aria-busy="true" aria-label="Loading">
            <div className="skel" style={{ height: 96 }} />
            <div className="skel" style={{ height: 140 }} />
            <div className="skel" style={{ height: 64 }} />
            <div className="skel" style={{ height: 64 }} />
          </div>
        )
      ) : data.needsSetup ? (
        <Onboarding onDone={reload} />
      ) : (
        <>
          <VisionCard settings={data.settings} ready={data.extrasReady} onSetup={() => setTab("settings")} />
          {data.repeatReady && <RepeatBanner reminders={data.repeats} today={today} onDone={onDoneRepeat} onSnooze={onSnoozeRepeat} />}
          <nav className="tabs" role="tablist" aria-label="Sections">
            {TABS.map((t) => {
              const open = t.id === "tasks" ? data.tasks.filter((x) => !x.done).length : 0;
              return (
                <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>
                  <span className="ticon"><Icon name={t.icon} />{open > 0 && <b className="badge">{open}</b>}</span>
                  <span>{t.label}</span>
                </button>
              );
            })}
          </nav>

          {tab === "habits" && !editing && (
            <HabitsView habits={data.habits} logs={data.logs} settings={data.settings} notes={data.notes} notesReady={data.notesReady} onNote={onNote} today={today} sel={sel} setSel={setSel} onLog={onLog} onEdit={() => setEditing(true)} />
          )}
          {tab === "habits" && editing && (
            <EditHabits habits={data.habits} onUpdate={onUpdateHabit} onAdd={onAddHabit} onDelete={onDeleteHabit} onReorder={onReorderHabits} onClose={() => setEditing(false)} cuesReady={data.extrasReady} syncReady={data.syncReady} dirReady={data.dirReady} growReady={data.growReady} />
          )}
          {tab === "goals" && <GoalsView ready={data.goalsReady} v2={data.goalsV2Ready} goals={data.yearGoals} items={data.goalItems} today={today} onAddGoal={onAddYearGoal} onUpdateGoal={onUpdateYearGoal} onDeleteGoal={onDeleteYearGoal} onAddItem={onAddGoalItem} onToggleItem={onToggleGoalItem} onUpdateItem={onUpdateGoalItem} onDeleteItem={onDeleteGoalItem} />}
          {tab === "insights" && <InsightsView habits={data.habits} logs={data.logs} notes={data.notes} settings={data.settings} today={today} />}
          {tab === "calendar" && <><RepeatReminders autoReady={data.autoReady} reminders={data.repeats} ready={data.repeatReady} today={today} onAdd={onAddRepeat} onUpdate={onUpdateRepeat} onDelete={onDeleteRepeat} onDone={onDoneRepeat} onSnooze={onSnoozeRepeat} /><DayTracker reminderDates={reminderDates} goals={data.calendarGoals} strikes={data.calendarStrikes} ready={data.calendarReady} autoStrikeReady={data.autoStrikeReady} today={today} onAdd={onAddGoal} onUpdate={onUpdateGoal} onDelete={onDeleteGoal} onReorder={onReorderGoals} onToggleStrike={onToggleStrike} /></>}
          {tab === "settings" && <SettingsView settings={data.settings} onUpdate={onUpdateSettings} onExport={onExport} onPrefs={(p) => { prefsRef.current = p; }} extrasReady={data.extrasReady} labelReady={data.labelReady} freshReady={data.freshReady} onResetAll={onResetAll} name={data.name} profileReady={data.profileReady} onUpdateName={onUpdateName} syncReady={data.syncReady} whatsapp={data.whatsapp} autoReady={data.autoReady} onSaveWhatsApp={onSaveWhatsApp} onTestWhatsApp={onTestWhatsApp} onGenerateToken={onGenerateToken} onAddFitness={onAddFitness} />}
          {tab === "tasks" && (
            <TasksView tasks={data.tasks} today={today} onAdd={onAddTask} onToggle={onToggleTask} onUpdate={onUpdateTask} onDelete={onDeleteTask} onReorder={onReorderTasks} taskPriorityReady={data.taskPriorityReady} />
          )}
        </>
      )}
      <Toast message={toast} onDone={() => setToast(null)} />
    </main>
  );
}
