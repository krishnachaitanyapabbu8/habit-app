"use client";

import { useState } from "react";
import { reviewText, weeklyReview } from "@/lib/coach";
import type { Habit, Logs, Notes, Settings } from "@/lib/habits";
import { TARGET_PCT } from "@/lib/insights";

interface Props { habits: Habit[]; logs: Logs; notes: Notes; settings: Settings; today: string }

const SOURCES: { label: string; url: string; note: string }[] = [
  { label: "UCL: how long does it take to form a habit", url: "https://www.ucl.ac.uk/news/2009/aug/how-long-does-it-take-form-habit", note: "66 days on average, from 18 to 254. One missed day did not matter much; many misses lowered the result." },
  { label: "Implementation intentions (NCI)", url: "https://cancercontrol.cancer.gov/brp/research/constructs/implementation-intentions", note: "If-then plans help most with a strong goal. Effects range from small to medium-large depending on the area." },
  { label: "The 12 Week Year, weekly score", url: "https://monday.com/blog/productivity/12-week-year-time-management-system/", note: "85% is widely cited as on pace. These are third-party summaries; the thresholds below 85% vary by source." },
  { label: "The what-the-hell effect", url: "https://hr.uky.edu/work-life-and-well-being/nutrition/eating-intention/what-heck-effect", note: "A lapse can snowball; being kind to yourself helps recovery. Mostly from diet research." },
];

export default function WeeklyReview({ habits, logs, notes, settings, today }: Props) {
  const [which, setWhich] = useState<"last" | "this">("last");
  const [copied, setCopied] = useState(false);
  const r = weeklyReview(habits, logs, notes, settings, today, which);

  async function copy() {
    try { await navigator.clipboard.writeText(reviewText(r)); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* clipboard blocked */ }
  }

  return (
    <section className="stack" aria-label="Weekly review">
      <h2>Weekly review</h2>
      <div className="seg2 two" role="radiogroup" aria-label="Which week">
        <button role="radio" aria-checked={which === "last"} onClick={() => setWhich("last")}>Last week</button>
        <button role="radio" aria-checked={which === "this"} onClick={() => setWhich("this")}>This week so far</button>
      </div>
      <div className="card review">
        <div className="rvhead">
          <span className={`rvscore ${r.band}`}>{r.score === null ? "–" : `${r.score}%`}</span>
          <span className="hint">{r.range}{r.prev !== null && r.score !== null ? ` · before: ${r.prev}%` : ""} · target {TARGET_PCT}%</span>
        </div>
        <p className="rvline">{r.headline}</p>
        {r.wins.length > 0 && <><h3>What went well</h3><ul>{r.wins.map((x, i) => <li key={i}>{x}</li>)}</ul></>}
        {r.fixes.length > 0 && <><h3>What to fix</h3><ul>{r.fixes.map((x, i) => <li key={i}>{x}</li>)}</ul></>}
        {r.focus.length > 0 && <><h3>Next week</h3><ul>{r.focus.map((x, i) => <li key={i}>{x}</li>)}</ul></>}
        {r.mood !== null && <p className="hint">Average mood {r.mood} / 5.</p>}
        {r.score !== null && <button type="button" className="mini" onClick={copy}>{copied ? "Copied" : "Copy review"}</button>}
      </div>
      <details className="doneBox">
        <summary>How these tips are made</summary>
        <p className="hint">Everything here is simple rules applied to your own entries. No AI is used and nothing leaves your account. The ideas come from the research below, which is suggestive rather than proof for any one person.</p>
        <ul className="srcs">
          {SOURCES.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer">{s.label}</a><span>{s.note}</span></li>)}
        </ul>
      </details>
    </section>
  );
}
