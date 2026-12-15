import { diff, longLabel } from "@/lib/dates";
import type { Settings } from "@/lib/habits";

export default function Wedding({ today, settings }: { today: string; settings: Settings }) {
  const left = diff(today, settings.wedding_date);
  const total = diff(settings.challenge_start, settings.wedding_date) + 1;
  const day = Math.max(0, Math.min(total, diff(settings.challenge_start, today) + 1));
  const label = settings.goal_label?.trim() ?? "";
  const wedding = !label || /^wedding$/i.test(label);
  const unit = (n: number) => (n === 1 ? "day" : "days");
  const num = left > 0 ? String(left) : left === 0 ? "Today" : String(-left);
  const title = wedding
    ? left > 0 ? `${unit(left)} to get married` : left === 0 ? "is your wedding day" : `${unit(-left)} married`
    : left > 0 ? `${unit(left)} to ${label}` : left === 0 ? `${label} day` : `${unit(-left)} since ${label}`;
  return (
    <section className="wedding" aria-live="polite">
      <span className="wdnum">{num}</span>
      <div className="wdtxt">
        <b>{title}</b>
        <span>{longLabel(settings.wedding_date)} · Day {day} of {total}</span>
      </div>
      <div className="wdbar"><i style={{ width: `${Math.round((day / total) * 100)}%` }} /></div>
    </section>
  );
}
