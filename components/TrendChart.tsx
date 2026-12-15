"use client";

import { useState } from "react";
import { addDays, diff, monthDay } from "@/lib/dates";

export interface Point { day: string; value: number }

interface Props {
  name: string;
  unit: string;
  points: Point[];
  from: string;
  to: string;
  goal: number | null;
}

const W = 320, H = 130, L = 36, R = 10, T = 12, B = 22;
const fmt = (n: number) => (Number.isInteger(n) ? n.toLocaleString("en-IN") : n.toLocaleString("en-IN", { maximumFractionDigits: 1 }));

/** One-series line chart for a number habit: thin line, dashed goal line, hover for exact values, table fallback. */
export default function TrendChart({ name, unit, points, from, to, goal }: Props) {
  const [hover, setHover] = useState<number | null>(null);
  const span = Math.max(1, diff(from, to));

  const values = points.map((p) => p.value);
  const lo0 = Math.min(...values, ...(goal ? [goal] : []));
  const hi0 = Math.max(...values, ...(goal ? [goal] : []));
  const pad = (hi0 - lo0 || Math.abs(hi0) || 1) * 0.15;
  const lo = lo0 >= 0 ? Math.max(0, lo0 - pad) : lo0 - pad;
  const hi = hi0 + pad;
  const x = (day: string) => L + (diff(from, day) / span) * (W - L - R);
  const y = (v: number) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);

  const ticks = [lo + (hi - lo) * 0.05, (lo + hi) / 2, hi - (hi - lo) * 0.05];
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(p.day).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  const last = points[points.length - 1];
  const first = points[0];
  const avg = values.reduce((s, v) => s + v, 0) / values.length;
  const change = last.value - first.value;

  function onMove(e: React.PointerEvent<SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    let best = 0;
    points.forEach((p, i) => { if (Math.abs(x(p.day) - px) < Math.abs(x(points[best].day) - px)) best = i; });
    setHover(best);
  }

  const h = hover === null ? null : points[hover];

  return (
    <div className="card trend">
      <div className="thead">
        <b>{name}</b>
        <span>{fmt(last.value)} {unit} <small>latest</small></span>
      </div>
      <p className="hint">
        Avg {fmt(avg)} {unit}
        {points.length > 1 && <> · {change > 0 ? "+" : ""}{fmt(Math.round(change * 10) / 10)} {unit} since {monthDay(first.day)}</>}
        {goal ? <> · goal {fmt(goal)}</> : null}
      </p>
      <div className="tbox">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${name} trend, ${points.length} logged days, latest ${fmt(last.value)} ${unit}`}
          onPointerMove={onMove} onPointerLeave={() => setHover(null)} onPointerDown={onMove}>
          {ticks.map((t, i) => (
            <g key={i}>
              <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} className="tgrid" />
              <text x={L - 6} y={y(t) + 3} textAnchor="end" className="ttext">{fmt(Math.round(t * 10) / 10)}</text>
            </g>
          ))}
          {goal ? <line x1={L} x2={W - R} y1={y(goal)} y2={y(goal)} className="tgoal" /> : null}
          <text x={L} y={H - 6} className="ttext">{monthDay(from)}</text>
          <text x={W - R} y={H - 6} textAnchor="end" className="ttext">{monthDay(addDays(from, span))}</text>
          {points.length > 1 && <path d={path} className="tline" />}
          {points.map((p) => <circle key={p.day} cx={x(p.day)} cy={y(p.value)} r={points.length > 40 ? 2.5 : 4} className="tdot" />)}
          {h && (
            <g>
              <line x1={x(h.day)} x2={x(h.day)} y1={T} y2={H - B} className="tcross" />
              <circle cx={x(h.day)} cy={y(h.value)} r={5.5} className="tdot on" />
            </g>
          )}
        </svg>
        {h && (
          <div className="ttip" style={{ left: `${(x(h.day) / W) * 100}%` }} role="status">
            <b>{fmt(h.value)} {unit}</b>
            <span>{monthDay(h.day)}</span>
          </div>
        )}
      </div>
      <details className="doneBox">
        <summary>View as table</summary>
        <table className="ttable">
          <thead><tr><th>Date</th><th>{name} ({unit})</th></tr></thead>
          <tbody>{[...points].reverse().map((p) => <tr key={p.day}><td>{monthDay(p.day)}</td><td>{fmt(p.value)}</td></tr>)}</tbody>
        </table>
      </details>
    </div>
  );
}
