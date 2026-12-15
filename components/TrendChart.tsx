"use client";

import { useState } from "react";
import type { Series } from "@/lib/trends";

const W = 320, H = 130, L = 40, R = 10, T = 12, B = 22;
const fmt = (n: number) => (Number.isInteger(n) ? n.toLocaleString("en-IN") : n.toLocaleString("en-IN", { maximumFractionDigits: 1 }));

/** One-series chart for a habit: a line (or bars) per bucket, dashed goal line, hover for exact values, table fallback. */
export default function TrendChart({ name, s }: { name: string; s: Series }) {
  const [hover, setHover] = useState<number | null>(null);
  const { points, unit, kind, goal, how } = s;
  const logged = points.filter((p) => p.value !== null) as (typeof points[number] & { value: number })[];
  if (!logged.length) return null;

  const values = logged.map((p) => p.value);
  const hi0 = Math.max(...values, goal ?? -Infinity);
  const lo0 = Math.min(...values, goal ?? Infinity);
  const bar = kind === "bar";
  const pad = (hi0 - lo0 || Math.abs(hi0) || 1) * 0.15;
  const lo = bar ? 0 : lo0 >= 0 ? Math.max(0, lo0 - pad) : lo0 - pad;
  const hi = hi0 + (bar ? (hi0 || 1) * 0.1 : pad);
  const n = points.length;
  const step = (W - L - R) / n;
  const x = (i: number) => L + step * (i + 0.5);
  const y = (v: number) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const ticks = [lo, (lo + hi) / 2, hi].map((t) => Math.round(t * 10) / 10);

  const idx = (p: (typeof logged)[number]) => points.indexOf(p);
  const path = logged.map((p, i) => `${i ? "L" : "M"}${x(idx(p)).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  const last = logged[logged.length - 1];
  const first = logged[0];
  const avg = values.reduce((a, v) => a + v, 0) / values.length;
  const change = Math.round((last.value - first.value) * 10) / 10;

  function onMove(e: React.PointerEvent<SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const i = Math.floor((((e.clientX - r.left) / r.width) * W - L) / step);
    setHover(Math.max(0, Math.min(n - 1, i)));
  }
  const h = hover === null ? null : points[hover];
  const labelEvery = Math.ceil(n / 6);

  return (
    <div className="card trend">
      <div className="thead">
        <b>{name}</b>
        <span>{fmt(last.value)} <small>{unit} · latest</small></span>
      </div>
      <p className="hint">
        {how} · avg {fmt(Math.round(avg * 10) / 10)}
        {logged.length > 1 && <> · {change > 0 ? "+" : ""}{fmt(change)} since {first.label}</>}
        {goal ? <> · goal {fmt(goal)}</> : null}
        {last.partial ? " · latest bar is still in progress" : ""}
      </p>
      <div className="tbox">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${name}, ${how}, ${logged.length} periods with data, latest ${fmt(last.value)} ${unit}`}
          onPointerMove={onMove} onPointerLeave={() => setHover(null)} onPointerDown={onMove}>
          {ticks.map((t, i) => (
            <g key={i}>
              <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} className="tgrid" />
              <text x={L - 6} y={y(t) + 3} textAnchor="end" className="ttext">{fmt(t)}</text>
            </g>
          ))}
          {points.map((p, i) => (i % labelEvery === 0 ? <text key={p.key} x={x(i)} y={H - 6} textAnchor="middle" className="ttext">{p.label}</text> : null))}
          {bar && points.map((p, i) => {
            if (p.value === null) return null;
            const bw = Math.max(3, Math.min(26, step - 2));
            const top = y(p.value);
            const bh = Math.max(p.value > 0 ? 2 : 0, H - B - top);
            return <path key={p.key} d={`M${x(i) - bw / 2},${H - B} v${-(bh - 4)} a4,4 0 0 1 4,-4 h${bw - 8} a4,4 0 0 1 4,4 v${bh - 4} z`} className={`tbar${p.partial ? " part" : ""}${hover === i ? " on" : ""}`} />;
          })}
          {goal ? <line x1={L} x2={W - R} y1={y(goal)} y2={y(goal)} className="tgoal" /> : null}
          {!bar && logged.length > 1 && <path d={path} className="tline" />}
          {!bar && logged.map((p) => <circle key={p.key} cx={x(idx(p))} cy={y(p.value)} r={n > 40 ? 2.5 : 4} className="tdot" />)}
          {h && h.value !== null && !bar && (
            <g>
              <line x1={x(hover!)} x2={x(hover!)} y1={T} y2={H - B} className="tcross" />
              <circle cx={x(hover!)} cy={y(h.value)} r={5.5} className="tdot on" />
            </g>
          )}
        </svg>
        {h && (
          <div className="ttip" style={{ left: `${(x(hover!) / W) * 100}%` }} role="status">
            <b>{h.value === null ? "No data" : `${fmt(h.value)} ${unit}`}</b>
            <span>{h.label}{h.partial ? " (so far)" : ""}</span>
          </div>
        )}
      </div>
      <details className="doneBox">
        <summary>View as table</summary>
        <table className="ttable">
          <thead><tr><th>{how.includes("week") ? "Week of" : how.includes("month") ? "Month" : "Date"}</th><th>{name} ({unit})</th></tr></thead>
          <tbody>{[...points].reverse().map((p) => <tr key={p.key}><td>{p.label}{p.partial ? " (so far)" : ""}</td><td>{p.value === null ? "–" : fmt(p.value)}</td></tr>)}</tbody>
        </table>
      </details>
    </div>
  );
}
