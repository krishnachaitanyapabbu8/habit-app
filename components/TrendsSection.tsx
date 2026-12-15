"use client";

import { useEffect, useState } from "react";
import type { Habit, Logs } from "@/lib/habits";
import { GRAINS, series, type Grain } from "@/lib/trends";
import TrendChart from "./TrendChart";

const KEY = "habit-trends";
const LIKELY = /step|workout|gym|weight|run|walk|sleep|calor|distance|exercise|train/i;

const defaults = (habits: Habit[]) => habits.filter((h) => h.type === "number" || LIKELY.test(h.name)).map((h) => h.id);

export default function TrendsSection({ habits, logs, today }: { habits: Habit[]; logs: Logs; today: string }) {
  const [grain, setGrain] = useState<Grain>("w");
  const [picked, setPicked] = useState<string[] | null>(null);

  useEffect(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) ?? "null");
      if (raw?.grain) setGrain(raw.grain);
      if (Array.isArray(raw?.picked)) setPicked(raw.picked);
    } catch { /* storage blocked or corrupt */ }
  }, []);

  const save = (g: Grain, p: string[] | null) => {
    try { localStorage.setItem(KEY, JSON.stringify({ grain: g, picked: p })); } catch { /* storage blocked */ }
  };

  const chosen = (picked ?? defaults(habits)).filter((id) => habits.some((h) => h.id === id));
  const toggle = (id: string) => {
    const next = chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id];
    setPicked(next);
    save(grain, next);
  };

  const shown = habits.filter((h) => chosen.includes(h.id));
  const charts = shown.map((h) => ({ h, s: series(h, logs, grain, today) })).filter(({ s }) => s.points.some((p) => p.value !== null));

  return (
    <section className="stack">
      <h2>Trends</h2>
      <div className="seg2" role="radiogroup" aria-label="Trend period">
        {GRAINS.map((g) => (
          <button key={g.id} role="radio" aria-checked={grain === g.id} onClick={() => { setGrain(g.id); save(g.id, picked); }}>{g.label}</button>
        ))}
      </div>
      <p className="hint">{GRAINS.find((g) => g.id === grain)?.window}. Steps, minutes and calories add up per week or month. Weight and sleep are averaged. Tick habits show days done.</p>

      <div className="chips" role="group" aria-label="Habits to chart">
        {habits.map((h) => (
          <button key={h.id} type="button" aria-pressed={chosen.includes(h.id)} className={chosen.includes(h.id) ? "on" : ""} onClick={() => toggle(h.id)}>{h.name}</button>
        ))}
      </div>

      {charts.length === 0 && <p className="hint card">{shown.length ? "No data in this period yet for the selected habits." : "Pick one or more habits above to chart them."}</p>}
      {charts.map(({ h, s }) => <TrendChart key={h.id} name={h.name} s={s} />)}
    </section>
  );
}
