"use client";

import { useMemo, useState } from "react";
import { addDays, diff, monthDay } from "@/lib/dates";
import { CATEGORIES, buildPlan, classify, defaultTargetDate, describeIdea, isCategory, toNewHabit, type Category, type HabitIdea } from "@/lib/atomic";
import { formatAmount, goalDir, isDone, streak, targetOn, type Habit, type Logs, type LogValue, type Task, type YearGoal } from "@/lib/habits";

type NewHabitPayload = ReturnType<typeof toNewHabit>;

interface Props {
  ready: boolean;
  goals: YearGoal[];
  habits: Habit[];
  tasks: Task[];
  logs: Logs;
  today: string;
  streakFrom: string | null;
  cuesReady: boolean;
  onAdd: (g: { title: string; target_date: string | null; category: Category }) => void;
  onUpdate: (id: string, p: Partial<YearGoal>) => void;
  onDelete: (g: YearGoal) => void;
  onAdopt: (goal: YearGoal, habits: NewHabitPayload[], tasks: { title: string; due_date: string }[]) => void;
  onLog: (h: Habit, date: string, v: LogValue | null) => void;
  onOpenHabits: () => void;
}

const EXAMPLES = ["Lose 10 kg", "Read 24 books", "Learn Spanish", "Save ₹1,20,000", "Run a half marathon", "Meditate every day"];

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** How many times you did the habit, across all linked habits. Each one is a vote for the person you want to be. */
function votes(hs: Habit[], logs: Logs): number {
  let n = 0;
  for (const [d, day] of Object.entries(logs)) for (const h of hs) if (isDone(h, day[h.id], d)) n++;
  return n;
}

function todayText(h: Habit, today: string): string {
  if (h.type === "number" && h.target && goalDir(h) === "min") return formatAmount(targetOn(h, today), h.unit);
  if (h.type === "number" && goalDir(h) === "max") return "log it";
  return "tick it off";
}

export default function GoalsView(p: Props) {
  const { ready, goals, habits, today } = p;
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(defaultTargetDate(today));

  if (!ready) {
    return (
      <section className="stack">
        <h2>Yearly goals</h2>
        <p className="hint bad">To use this, run supabase/migration-016-year-goals.sql in Supabase, then reload.</p>
      </section>
    );
  }

  const linked = (g: YearGoal) => habits.filter((h) => h.goal_id === g.id);
  const focus = goals.filter((g) => !g.done).flatMap((g) => linked(g).map((h) => ({ g, h })));
  const open = focus.filter(({ h }) => !isDone(h, p.logs[today]?.[h.id], today));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const t = title.trim();
    if (!t) return;
    p.onAdd({ title: t, target_date: date || null, category: classify(t)[0] });
    setTitle("");
  }

  return (
    <section className="stack">
      <div className="head"><h2>Yearly goals</h2><span className="hint">{goals.length}</span></div>

      {focus.length > 0 && (
        <div className="card gltoday">
          <div className="glthead">
            <b>{open.length === 0 ? "All done for your goals today" : `Today for your goals: ${open.length} left`}</b>
            <button type="button" className="link" onClick={p.onOpenHabits}>Open Habits</button>
          </div>
          {focus.map(({ g, h }) => {
            const done = isDone(h, p.logs[today]?.[h.id], today);
            return (
              <div key={h.id} className={`gltrow ${done ? "done" : ""}`}>
                {h.type === "check" ? (
                  <button type="button" className="gltick" aria-label={`${done ? "Undo" : "Mark done"}: ${h.name}`} aria-pressed={done} onClick={() => p.onLog(h, today, done ? null : true)}>{done ? "✓" : ""}</button>
                ) : (
                  <span className="gltick static" aria-hidden="true">{done ? "✓" : ""}</span>
                )}
                <div>
                  <b>{h.name}</b>
                  <span>{todayText(h, today)}{h.cue ? ` · ${h.cue}` : ""}</span>
                  <span className="glfor">for {g.title}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <form className="dtform rptform" onSubmit={submit}>
        <input aria-label="Your goal" placeholder="What do you want to achieve? e.g. Lose 10 kg" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />
        <label><span className="sr">Achieve it by</span>
          <input type="date" aria-label="Achieve it by" value={date} min={today} onChange={(e) => setDate(e.target.value)} />
        </label>
        <button className="primary" disabled={!title.trim()}>Add goal and get my plan</button>
      </form>
      <div className="chips" aria-label="Examples">
        {EXAMPLES.map((x) => <button key={x} type="button" onClick={() => setTitle(x)}>{x}</button>)}
      </div>
      <p className="hint">Write what you want to achieve. Daily Arc reads it and suggests a plan built on the four laws of Atomic Habits: tiny daily habits that grow, and a few one-time steps that make the habit easy. Pick the ones you like and they go straight into your Habits and Tasks. Nothing is sent anywhere: the plan is worked out on your device.</p>

      {goals.length === 0 && <p className="hint">No goals yet. Add your first one above.</p>}
      {goals.map((g) => <GoalCard key={g.id} g={g} {...p} mine={linked(g)} />)}
    </section>
  );
}

function GoalCard(p: Props & { g: YearGoal; mine: Habit[] }) {
  const { g, mine, today, habits, tasks } = p;
  const cat: Category = isCategory(g.category) ? g.category : classify(g.title)[0];
  const plan = useMemo(() => buildPlan(g.title, cat, today, g.target_date), [g.title, cat, today, g.target_date]);
  const [open, setOpen] = useState(mine.length === 0 && !g.done);
  const [pick, setPick] = useState<Record<string, boolean>>({});
  const [setupPick, setSetupPick] = useState<Record<string, boolean>>({});
  const [cues, setCues] = useState<Record<string, string>>({});

  const daysLeft = g.target_date ? diff(today, g.target_date) : null;
  const totalVotes = votes(mine, p.logs);

  const status = (idea: HabitIdea): "added" | "have" | "new" => {
    if (mine.some((h) => same(h.name, idea.name))) return "added";
    if (habits.some((h) => same(h.name, idea.name))) return "have";
    return "new";
  };
  const habitOn = (idea: HabitIdea) => pick[`${cat}:${idea.key}`] ?? idea.core;
  const setupDone = (t: string) => tasks.some((x) => x.title === t);
  const setupOn = (t: string) => setupPick[`${cat}:${t}`] ?? true;

  const chosenHabits = plan.habits.filter((i) => status(i) === "new" && habitOn(i));
  const chosenSetup = plan.setup.filter((s) => !setupDone(s.title) && setupOn(s.title));
  const count = chosenHabits.length + chosenSetup.length;

  function adopt() {
    p.onAdopt(
      g,
      chosenHabits.map((i) => toNewHabit(i, g.id, today, p.cuesReady ? cues[`${cat}:${i.key}`] ?? i.cue : "")),
      chosenSetup.map((s) => ({ title: s.title, due_date: addDays(today, s.days) })),
    );
    setOpen(false);
  }

  return (
    <div className={`card glcard ${g.done ? "gldone" : ""}`}>
      <div className="glhead">
        <div>
          <b>{g.title}</b>
          <span>
            {g.done ? "Achieved" : daysLeft === null ? "No date set" : daysLeft > 0 ? `${daysLeft} days to go · by ${monthDay(g.target_date!)}` : daysLeft === 0 ? "Due today" : `${-daysLeft} days past ${monthDay(g.target_date!)}`}
            {` · ${plan.label}`}
          </span>
        </div>
        <button type="button" className="x" aria-label={`Delete goal ${g.title}`} onClick={() => p.onDelete(g)}>✕</button>
      </div>

      {mine.length > 0 && (
        <div className="glmine">
          <p className="glvotes"><b>{totalVotes}</b> {totalVotes === 1 ? "vote" : "votes"} for the person who says: <i>{plan.identity}</i></p>
          {mine.map((h) => {
            const s = streak(h, p.logs, today, p.streakFrom);
            return (
              <div key={h.id} className="glhab">
                <span>{h.name}</span>
                <span className="hint">{todayText(h, today)}{s > 0 ? ` · ${s}-day streak` : ""}</span>
              </div>
            );
          })}
        </div>
      )}

      <div className="rptact">
        <button type="button" className="mini" onClick={() => setOpen((v) => !v)} aria-expanded={open}>{open ? "Hide plan" : mine.length ? "See the plan" : "Get my plan"}</button>
        <button type="button" className="link" onClick={() => p.onUpdate(g.id, { done: !g.done })}>{g.done ? "Reopen" : "Mark achieved"}</button>
        <label className="glwhen"><span className="sr">Achieve it by</span>
          <input type="date" aria-label={`Date to achieve ${g.title}`} value={g.target_date ?? ""} onChange={(e) => p.onUpdate(g.id, { target_date: e.target.value || null })} />
        </label>
      </div>

      {open && (
        <div className="glplan">
          <div className="chips" role="group" aria-label="Type of goal">
            {CATEGORIES.map((c) => (
              <button key={c.key} type="button" className={c.key === cat ? "on" : ""} aria-pressed={c.key === cat} onClick={() => p.onUpdate(g.id, { category: c.key })}>{c.label}</button>
            ))}
          </div>
          <p className="hint">Not the right kind of goal? Pick another type and the plan changes.</p>

          <p className="glid">Become the person who says: <b>{plan.identity}</b></p>
          {plan.math && <p className="glmath">{plan.math}</p>}

          <h4>Daily habits <span>start small, then they grow</span></h4>
          {plan.habits.map((i) => {
            const st = status(i);
            const k = `${cat}:${i.key}`;
            return (
              <div key={i.key} className={`glidea ${st !== "new" ? "taken" : ""}`}>
                <label>
                  <input type="checkbox" disabled={st !== "new"} checked={st === "new" ? habitOn(i) : true} onChange={(e) => setPick((x) => ({ ...x, [k]: e.target.checked }))} />
                  <span><b>{i.name}</b> {st === "added" ? <em>Added</em> : st === "have" ? <em>You already track this</em> : !i.core ? <em>Optional</em> : null}</span>
                </label>
                <p className="hint">{describeIdea(i, today)}. On a bad day: {i.tiny.charAt(0).toLowerCase() + i.tiny.slice(1)}.</p>
                {st === "new" && p.cuesReady && (
                  <input className="cuein" aria-label={`When will you do ${i.name}?`} maxLength={80} value={cues[k] ?? i.cue} onChange={(e) => setCues((x) => ({ ...x, [k]: e.target.value }))} placeholder="After I…" />
                )}
              </div>
            );
          })}

          <h4>One-time setup <span>make it easy this week</span></h4>
          {plan.setup.map((s) => {
            const done = setupDone(s.title);
            return (
              <div key={s.title} className={`glidea ${done ? "taken" : ""}`}>
                <label>
                  <input type="checkbox" disabled={done} checked={done ? true : setupOn(s.title)} onChange={(e) => setSetupPick((x) => ({ ...x, [`${cat}:${s.title}`]: e.target.checked }))} />
                  <span>{s.title} {done ? <em>Added</em> : <em>{s.days === 0 ? "today" : `in ${s.days} day${s.days === 1 ? "" : "s"}`}</em>}</span>
                </label>
              </div>
            );
          })}

          <button type="button" className="primary" disabled={count === 0} onClick={adopt}>
            {count === 0 ? "Everything is added" : `Add ${count} to my day`}
          </button>

          <details>
            <summary>The four laws behind this plan</summary>
            <ul className="gllaws">
              <li><b>1. Make it obvious.</b> {plan.laws.obvious}</li>
              <li><b>2. Make it attractive.</b> {plan.laws.attractive}</li>
              <li><b>3. Make it easy.</b> {plan.laws.easy}</li>
              <li><b>4. Make it satisfying.</b> {plan.laws.satisfying}</li>
            </ul>
          </details>
          <details>
            <summary>Your journey in four phases</summary>
            <ul className="gllaws">
              {plan.roadmap.map((r) => <li key={r.phase}><b>{r.phase}</b> ({monthDay(r.from)} to {monthDay(r.to)}). {r.text}</li>)}
            </ul>
          </details>
        </div>
      )}
    </div>
  );
}
