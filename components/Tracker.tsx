"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { todayKey } from "@/lib/dates";
import { loadAll, saveLog, saveNote, updateSettings, toCsv, addHabit, updateHabit, deleteHabit, addTask, updateTask, deleteTask, savePositions, type AppData } from "@/lib/data";
import { HEALTH_METRICS, isDone, isSkip, type Habit, type LogValue, type Settings, type Task } from "@/lib/habits";
import { loadPrefs, notify, savePrefs, type ReminderPrefs } from "@/lib/reminders";
import HabitsView from "./HabitsView";
import EditHabits from "./EditHabits";
import TasksView from "./TasksView";
import Wedding from "./Wedding";
import InsightsView from "./InsightsView";
import SettingsView from "./SettingsView";
import VisionCard from "./VisionCard";

type Tab = "habits" | "insights" | "tasks" | "settings";

const message = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong");

export default function Tracker({ onSignOut }: { onSignOut: () => void }) {
  const [data, setData] = useState<AppData | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("habits");
  const [editing, setEditing] = useState(false);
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
      const open = d.habits.filter((h) => { const v = d.logs[day]?.[h.id]; return !isDone(h, v) && !isSkip(v); });
      prefs.lastSent = day;
      savePrefs(prefs);
      if (open.length) notify("Daily habits", `${open.length} habit${open.length === 1 ? "" : "s"} still open today. Don't miss twice.`);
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
        <h1>Daily habits</h1>
        <button className="link" onClick={onSignOut}>Sign out</button>
      </header>

      {err && (
        <div className="err" role="alert">
          <span>{err}</span>
          <button className="link" onClick={() => setErr(null)}>Dismiss</button>
        </div>
      )}

      {!data ? (
        <p className="hint">{err ? "Could not load your data." : "Loading…"}</p>
      ) : (
        <>
          <Wedding today={today} settings={data.settings} />
          <VisionCard settings={data.settings} ready={data.extrasReady} onSetup={() => setTab("settings")} />
          <div className="tabs" role="tablist">
            {([["habits", "Habits"], ["insights", "Insights"], ["tasks", `Tasks${data.tasks.some((t) => !t.done) ? ` (${data.tasks.filter((t) => !t.done).length})` : ""}`], ["settings", "Settings"]] as [Tab, string][]).map(([id, label]) => (
              <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{label}</button>
            ))}
          </div>

          {tab === "habits" && !editing && (
            <HabitsView habits={data.habits} logs={data.logs} settings={data.settings} notes={data.notes} notesReady={data.notesReady} onNote={onNote} today={today} sel={sel} setSel={setSel} onLog={onLog} onEdit={() => setEditing(true)} />
          )}
          {tab === "habits" && editing && (
            <EditHabits habits={data.habits} onUpdate={onUpdateHabit} onAdd={onAddHabit} onDelete={onDeleteHabit} onReorder={onReorderHabits} onClose={() => setEditing(false)} cuesReady={data.extrasReady} syncReady={data.syncReady} />
          )}
          {tab === "insights" && <InsightsView habits={data.habits} logs={data.logs} notes={data.notes} settings={data.settings} today={today} />}
          {tab === "settings" && <SettingsView settings={data.settings} onUpdate={onUpdateSettings} onExport={onExport} onPrefs={(p) => { prefsRef.current = p; }} extrasReady={data.extrasReady} syncReady={data.syncReady} onGenerateToken={onGenerateToken} onAddFitness={onAddFitness} />}
          {tab === "tasks" && (
            <TasksView tasks={data.tasks} today={today} onAdd={onAddTask} onToggle={onToggleTask} onUpdate={onUpdateTask} onDelete={onDeleteTask} onReorder={onReorderTasks} />
          )}
        </>
      )}
    </main>
  );
}
