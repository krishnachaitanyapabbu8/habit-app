import type { WeekScore } from "@/lib/insights";
import { TARGET_PCT } from "@/lib/insights";

export default function WeeklyScore({ score }: { score: WeekScore }) {
  const { pct, needed, reachable, last, daysLeft } = score;
  const hit = needed === 0;
  const msg = hit
    ? "Target reached. Keep the week clean."
    : !reachable
      ? "Target out of reach this week. Protect next week: don't miss twice."
      : `${needed} more habit${needed === 1 ? "" : "s"} to hit ${TARGET_PCT}%${daysLeft ? `, ${daysLeft} day${daysLeft === 1 ? "" : "s"} left after today` : " (last day of the week)"}.`;
  return (
    <section className="card wscore" aria-label="Weekly score">
      <div className="wshead">
        <div>
          <span className="wsnum" data-hit={hit}>{pct}%</span>
          <span className="wslabel">Weekly score</span>
        </div>
        <span className="wslast">{last === null ? "No last week yet" : `Last week ${last}%`}</span>
      </div>
      <div className="wsbar" role="img" aria-label={`${pct}% of habits done this week, target ${TARGET_PCT}%`}>
        <i style={{ width: `${pct}%` }} className={hit ? "hit" : ""} />
        <span className="wstarget" style={{ left: `${TARGET_PCT}%` }} title={`Target ${TARGET_PCT}%`} />
      </div>
      <p className="hint">{msg}</p>
    </section>
  );
}
