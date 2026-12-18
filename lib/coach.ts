import { addDays, diff, dowIndex, monthDay } from "./dates";
import { isDone, isSkip, streak, type Habit, type Logs, type Notes, type Settings } from "./habits";
import { TARGET_PCT, byWeekday, daysBetween, overall, perDay, perHabit, weekScore } from "./insights";

export type Tone = "good" | "warn" | "info";
export interface Insight {
  id: string;
  tone: Tone;
  title: string;
  body: string;
  action?: "edit";
}

const DAYS = ["Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays", "Sundays"];
const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const MILESTONES = [7, 14, 21, 30, 45, 60, 66, 75, 100];

const status = (h: Habit, logs: Logs, k: string): "done" | "skip" | "miss" => {
  const v = logs[k]?.[h.id];
  return isDone(h, v, k) ? "done" : isSkip(v) ? "skip" : "miss";
};
const names = (hs: Habit[]) => (hs.length <= 2 ? hs.map((h) => h.name).join(" and ") : `${hs[0].name}, ${hs[1].name} and ${hs.length - 2} more`);
const windowDays = (settings: Settings, today: string, n: number) => {
  const from = addDays(today, -(n - 1));
  return daysBetween(from < settings.challenge_start ? settings.challenge_start : from, today);
};

/**
 * Rule-based coach. Every rule is a plain threshold on the user's own data, so it is free, instant and private.
 * Ordered by priority; the UI shows the first few.
 */
export function coachInsights(habits: Habit[], logs: Logs, notes: Notes, settings: Settings, today: string): Insight[] {
  const out: Insight[] = [];
  if (!habits.length) return out;
  const yesterday = addDays(today, -1);
  const before = addDays(today, -2);

  // Coming back after a gap: no guilt, restart today.
  const logged = Object.keys(logs).filter((k) => Object.keys(logs[k] ?? {}).length).sort();
  if (!logged.length) return out;
  const last = logged[logged.length - 1];
  if (last && diff(last, today) >= 3) {
    out.push({ id: "welcome-back", tone: "info", title: "Welcome back", body: `It has been ${diff(last, today)} days since your last entry. One gap does not undo your progress. Do just one habit today and the rest follows.` });
  }

  // Never miss twice: a single miss yesterday, nothing done yet today.
  if (yesterday >= settings.challenge_start) {
    const risk = habits.filter((h) => status(h, logs, yesterday) === "miss" && status(h, logs, today) === "miss" && status(h, logs, before) !== "miss");
    if (risk.length) {
      out.push({
        id: "never-miss-twice", tone: "warn", title: "Never miss twice",
        body: `You missed ${names(risk)} yesterday. One miss barely matters, two in a row starts a slide. Do the smallest version today, even two minutes.`,
      });
    }
  }

  // Weekly score pace (12 Week Year: 85%).
  const ws = weekScore(habits, logs, today);
  const weekHasEntry = daysBetween(addDays(today, -dowIndex(today)), today).some((k) => Object.keys(logs[k] ?? {}).length > 0);
  if (!weekHasEntry) {
    // nothing logged yet this week: stay quiet about pace
  } else if (ws.needed === 0 && ws.pct > 0) {
    out.push({ id: "pace-hit", tone: "good", title: `Weekly target reached: ${ws.pct}%`, body: `You are above ${TARGET_PCT}% this week. Keep the routine steady rather than adding more.` });
  } else if (ws.needed > 0 && ws.reachable && ws.daysLeft >= 1) {
    out.push({ id: "pace-gap", tone: "info", title: `${ws.needed} more to reach ${TARGET_PCT}% this week`, body: `${ws.daysLeft} day${ws.daysLeft === 1 ? "" : "s"} left after today. About ${Math.ceil(ws.needed / (ws.daysLeft + 1))} extra habit${Math.ceil(ws.needed / (ws.daysLeft + 1)) === 1 ? "" : "s"} a day gets you there.` });
  } else if (ws.needed > 0 && !ws.reachable) {
    out.push({ id: "pace-miss", tone: "info", title: "This week's target is out of reach", body: "That is fine. A rough week is data, not a verdict. Aim to finish it steadily and start Monday fresh." });
  }

  // Streak milestones within two days.
  const near = habits
    .map((h) => ({ h, s: streak(h, logs, today, settings.streak_from) }))
    .map((x) => ({ ...x, m: MILESTONES.find((m) => m > x.s && m - x.s <= 2) }))
    .filter((x) => x.s >= 3 && x.m)
    .sort((a, b) => b.s - a.s)[0];
  if (near?.m) {
    out.push({ id: "milestone", tone: "good", title: `${near.m - near.s} day${near.m - near.s === 1 ? "" : "s"} to a ${near.m}-day streak`, body: `${near.h.name} is at ${near.s} days. Protect it today.` });
  }

  // Habits that keep failing and have no cue: suggest an if-then plan.
  const d14 = windowDays(settings, today, 14);
  const weak = perHabit(habits, logs, d14)
    .filter(({ habit, rate }) => rate.possible >= 7 && rate.pct < 60 && !habit.cue)
    .sort((a, b) => a.rate.pct - b.rate.pct)[0];
  if (weak) {
    out.push({
      id: `cue-${weak.habit.id}`, tone: "info", title: `${weak.habit.name} is at ${weak.rate.pct}% over two weeks`,
      body: "Try an if-then plan: attach it to something you already do, like “After I finish breakfast, I will…”. Add it as a cue.", action: "edit",
    });
  }

  // Weakest weekday over four weeks.
  const d28 = windowDays(settings, today, 28);
  if (d28.length >= 14) {
    const wk = byWeekday(habits, logs, d28).map((r, i) => ({ r, i })).filter((x) => x.r.possible > 0);
    if (wk.length >= 5) {
      const worst = wk.reduce((b, x) => (x.r.pct < b.r.pct ? x : b));
      const best = wk.reduce((b, x) => (x.r.pct > b.r.pct ? x : b));
      if (best.r.pct - worst.r.pct >= 20 && worst.r.pct < 75) {
        out.push({ id: "weak-day", tone: "info", title: `${DAYS[worst.i]} are your weakest day (${worst.r.pct}%)`, body: `Your best is ${DAYS[best.i]} at ${best.r.pct}%. Decide in advance what you will do on ${DAYS[worst.i]}, so it is not left to willpower.` });
      }
    }
  }

  // Mood and completion tend to go together.
  const d30 = windowDays(settings, today, 30);
  const moodDays = d30.filter((k) => notes[k]?.mood).map((k) => ({ m: notes[k].mood as number, r: overall(habits, logs, [k]) })).filter((x) => x.r.possible > 0);
  const low = moodDays.filter((x) => x.m <= 2);
  const high = moodDays.filter((x) => x.m >= 4);
  if (low.length >= 3 && high.length >= 3) {
    const avg = (xs: typeof low) => Math.round(xs.reduce((s, x) => s + x.r.pct, 0) / xs.length);
    if (avg(high) - avg(low) >= 15) {
      out.push({ id: "mood", tone: "info", title: "Low-mood days and missed habits go together", body: `You finish about ${avg(low)}% on low-mood days against ${avg(high)}% on good days. On a rough day, lower the bar instead of skipping: do the minimum version.` });
    }
  }

  // Habit formation takes a long and variable time.
  const counts = habits
    .map((h) => ({ h, n: Object.keys(logs).filter((k) => isDone(h, logs[k]?.[h.id], k)).length }))
    .filter((x) => x.n >= 7 && x.n < 66)
    .sort((a, b) => b.n - a.n)[0];
  if (counts) {
    out.push({ id: "formation", tone: "info", title: `${counts.h.name}: ${counts.n} days done`, body: "In one study, habits took 66 days on average to feel automatic, with a range from 18 to 254. If it still takes effort, that is normal." });
  }

  // A perfect yesterday deserves a mention.
  const y = overall(habits, logs, [yesterday]);
  if (y.possible > 0 && y.done === y.possible) {
    out.push({ id: "perfect", tone: "good", title: "A perfect day yesterday", body: "Every habit done. Notice what made it easy and repeat that." });
  }
  return out;
}

export interface Review {
  range: string;
  which: "last" | "this";
  score: number | null;
  prev: number | null;
  band: "on" | "good" | "low" | "none";
  headline: string;
  wins: string[];
  fixes: string[];
  focus: string[];
  perfect: number;
  mood: number | null;
}

/** The weekly review, in the shape of The 12 Week Year's weekly meeting: score, what to keep, what to change, next week's plan. */
export function weeklyReview(habits: Habit[], logs: Logs, notes: Notes, settings: Settings, today: string, which: "last" | "this"): Review {
  const monday = addDays(today, -dowIndex(today));
  const start = which === "last" ? addDays(monday, -7) : monday;
  const hasEntry = (k: string) => Object.keys(logs[k] ?? {}).length > 0;
  const days = daysBetween(start, addDays(start, 6)).filter((k) => k < today || (k === today && (which === "last" || hasEntry(k))));
  const prevDays = daysBetween(addDays(start, -7), addDays(start, -1));
  const tot = overall(habits, logs, days);
  const prevTot = overall(habits, logs, prevDays);
  const score = tot.possible && days.some(hasEntry) ? tot.pct : null;
  const prev = prevTot.possible ? prevTot.pct : null;
  const range = `${monthDay(start)} to ${monthDay(days[days.length - 1] ?? start)}`;

  const empty: Review = { range, which, score, prev, band: "none", headline: "No entries for this week yet.", wins: [], fixes: [], focus: [], perfect: 0, mood: null };
  if (score === null) return empty;

  const band = score >= TARGET_PCT ? "on" : score >= 70 ? "good" : "low";
  const headline =
    band === "on" ? `On pace: ${score}% (target ${TARGET_PCT}%). Keep the plan steady.`
    : band === "good" ? `Good week: ${score}%. About ${TARGET_PCT - score} points short of ${TARGET_PCT}%, so one change can close it.`
    : `${score}%: execution slipped. A rough week is data, not a verdict. Pick one thing to fix.`;

  const rates = perHabit(habits, logs, days).filter((x) => x.rate.possible >= 3);
  const best = [...rates].sort((a, b) => b.rate.pct - a.rate.pct)[0];
  const worst = [...rates].sort((a, b) => a.rate.pct - b.rate.pct)[0];
  const perfect = days.filter((k) => { const r = overall(habits, logs, [k]); return r.possible > 0 && r.done === r.possible; }).length;
  const end = days[days.length - 1];
  const longest = habits.map((h) => ({ h, s: streak(h, logs, end, settings.streak_from) })).sort((a, b) => b.s - a.s)[0];
  const dayRates = perDay(habits, logs, days).filter((d) => d.rate.possible > 0);
  const toughDay = [...dayRates].sort((a, b) => a.rate.pct - b.rate.pct)[0];
  const moodDays = days.filter((k) => notes[k]?.mood);
  const mood = moodDays.length ? Math.round((moodDays.reduce((s, k) => s + (notes[k].mood ?? 0), 0) / moodDays.length) * 10) / 10 : null;

  const wins: string[] = [];
  if (prev !== null && score > prev) wins.push(`Up ${score - prev} points on the week before (${prev}%).`);
  if (perfect) wins.push(`${perfect} perfect day${perfect === 1 ? "" : "s"}.`);
  if (best && best.rate.pct >= 85) wins.push(`${best.habit.name} was your strongest at ${best.rate.pct}%.`);
  if (longest && longest.s >= 5) wins.push(`${longest.h.name} has a ${longest.s}-day streak.`);
  if (!wins.length) wins.push("You logged this week. Showing up to track is the habit under every other habit.");

  const fixes: string[] = [];
  if (prev !== null && score < prev) fixes.push(`Down ${prev - score} points from last week (${prev}%).`);
  if (worst && worst.rate.pct < 70) fixes.push(`${worst.habit.name} was weakest at ${worst.rate.pct}% (${worst.rate.done} of ${worst.rate.possible}).`);
  if (toughDay && toughDay.rate.pct < score - 10) fixes.push(`${DAY_NAMES[dowIndex(toughDay.day)]} was the toughest day (${toughDay.rate.pct}%).`);
  for (const h of habits) {
    const seq = days.filter((k) => status(h, logs, k) !== "skip");
    if (seq.some((k, i) => i > 0 && status(h, logs, k) === "miss" && status(h, logs, seq[i - 1]) === "miss")) { fixes.push(`${h.name} was missed two days in a row at least once.`); break; }
  }

  const focus: string[] = [];
  if (worst && worst.rate.pct < 70) {
    focus.push(worst.habit.cue
      ? `Shrink ${worst.habit.name} to a two-minute version for next week, keeping the cue “${worst.habit.cue}”.`
      : `Give ${worst.habit.name} a cue: “After I [something you do daily], I will ${worst.habit.name.toLowerCase()}”.`);
  }
  if (toughDay && toughDay.rate.pct < score - 10) focus.push(`Plan ${DAY_NAMES[dowIndex(toughDay.day)]} in advance: decide the easiest time for each habit.`);
  if (band === "on") focus.push("Do not add more habits. Raise the bar on one habit only if it felt easy.");
  if (band === "low") focus.push("Cut to the 3 habits that matter most for a week, then add the rest back.");
  if (!focus.length) focus.push("Repeat what worked this week and protect your weakest day.");

  return { range, which, score, prev, band, headline, wins, fixes, focus: focus.slice(0, 3), perfect, mood };
}

export function reviewText(r: Review): string {
  if (r.score === null) return `Weekly review (${r.range})\nNo entries yet.`;
  const list = (t: string, xs: string[]) => (xs.length ? `\n${t}\n${xs.map((x) => `- ${x}`).join("\n")}` : "");
  return `Weekly review (${r.range})\nScore: ${r.score}%${r.prev !== null ? ` (previous ${r.prev}%)` : ""}\n${r.headline}${list("What went well", r.wins)}${list("What to fix", r.fixes)}${list("Next week", r.focus)}`;
}
