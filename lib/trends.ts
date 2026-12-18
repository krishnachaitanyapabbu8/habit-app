import { addDays, dowIndex } from "./dates";
import { isDone, type Habit, type Logs } from "./habits";

export type Grain = "d" | "w" | "m";

export const GRAINS: { id: Grain; label: string; window: string }[] = [
  { id: "d", label: "Daily", window: "last 30 days" },
  { id: "w", label: "Weekly", window: "last 12 weeks" },
  { id: "m", label: "Monthly", window: "last 6 months" },
];

export interface Bucket { key: string; label: string; days: string[] }
export interface TrendPoint { key: string; label: string; value: number | null; partial: boolean }

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const monthShort = (k: string) => MONTHS[Number(k.slice(5, 7)) - 1];
const dayLabel = (k: string) => `${Number(k.slice(8, 10))} ${monthShort(k)}`;

/** Buckets ending today, oldest first. Days after today are never included. */
export function buckets(g: Grain, today: string): Bucket[] {
  if (g === "d") {
    return Array.from({ length: 30 }, (_, i) => addDays(today, i - 29)).map((k) => ({ key: k, label: dayLabel(k), days: [k] }));
  }
  if (g === "w") {
    const monday = addDays(today, -dowIndex(today));
    return Array.from({ length: 12 }, (_, i) => {
      const start = addDays(monday, -7 * (11 - i));
      const days = Array.from({ length: 7 }, (_, j) => addDays(start, j)).filter((k) => k <= today);
      return { key: start, label: dayLabel(start), days };
    });
  }
  const out: Bucket[] = [];
  let y = Number(today.slice(0, 4)), m = Number(today.slice(5, 7));
  for (let i = 0; i < 6; i++) {
    const key = `${y}-${String(m).padStart(2, "0")}`;
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const days = Array.from({ length: last }, (_, d) => `${key}-${String(d + 1).padStart(2, "0")}`).filter((k) => k <= today);
    out.unshift({ key, label: MONTHS[m - 1], days });
    if (--m === 0) { m = 12; y--; }
  }
  return out;
}

const SUM_UNITS = new Set(["steps", "kcal", "cal", "min", "mins", "km", "mi", "reps", "l", "ml"]);

/** Numbers like steps and minutes add up over a week; things like weight or sleep are averaged. */
export const aggregate = (h: Habit): "sum" | "avg" => (SUM_UNITS.has((h.unit ?? "").toLowerCase()) ? "sum" : "avg");

export interface Series {
  points: TrendPoint[];
  unit: string;
  kind: "line" | "bar";
  how: string;
  /** Reference value per bucket, or null when there is no meaningful goal line. */
  goal: number | null;
}

export function series(h: Habit, logs: Logs, g: Grain, today: string): Series {
  const bs = buckets(g, today);
  const isNum = h.type === "number";
  const agg = aggregate(h);

  const points: TrendPoint[] = bs.map((b) => {
    const partial = b.days[b.days.length - 1] === today && g !== "d";
    if (isNum) {
      const vals = b.days.map((k) => logs[k]?.[h.id]).filter((v): v is number => typeof v === "number");
      if (!vals.length) return { key: b.key, label: b.label, value: null, partial };
      const sum = vals.reduce((s, v) => s + v, 0);
      return { key: b.key, label: b.label, value: Math.round((agg === "sum" ? sum : sum / vals.length) * 10) / 10, partial };
    }
    return { key: b.key, label: b.label, value: b.days.filter((k) => isDone(h, logs[k]?.[h.id], k)).length, partial };
  });

  while (points.length > 1 && points[0].value === null) points.shift();
  // Tick habits have a 0 for every empty period; drop the leading run but keep a little context.
  if (!isNum) while (points.length > 4 && points[0].value === 0) points.shift();

  if (!isNum) {
    return { points, unit: "days done", kind: "bar", how: g === "d" ? "1 = done" : "days done per " + (g === "w" ? "week" : "month"), goal: g === "w" ? 7 : null };
  }
  const t = h.grow_pct ? 0 : h.target || 0; // a growing goal has no single line to draw
  const unit = h.unit ?? "";
  if (agg === "avg") return { points, unit, kind: "line", how: g === "d" ? "daily value" : "average of logged days", goal: t || null };
  return { points, unit, kind: g === "d" ? "line" : "bar", how: g === "d" ? "daily value" : g === "w" ? "weekly total" : "monthly total", goal: t ? (g === "d" ? t : g === "w" ? t * 7 : null) : null };
}
