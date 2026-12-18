import { diff, longLabel } from "@/lib/dates";
import { daysBetween, overall, perfectDays, weekScore } from "@/lib/insights";
import type { Habit, Logs, Settings } from "@/lib/habits";

interface Props { today: string; settings: Settings; habits?: Habit[]; logs?: Logs }

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

/** One line that matches where you are in the countdown. */
function phase(left: number, pct: number, label: string): string {
  if (left < 0) return "Congratulations. The journey paid off.";
  if (left === 0) return `Today is the day. Enjoy every moment.`;
  if (left === 1) return `One more sleep until ${label || "the wedding"}.`;
  if (left <= 7) return "Final week. Rest, hydrate, keep the small habits going.";
  if (left <= 21) return "Final stretch. Protect your routines, they are your edge.";
  if (pct >= 50) return "Past halfway. Consistency is doing the work now.";
  if (pct >= 25) return "A quarter done. The habit is starting to stick.";
  return "Early days. Show up daily; the first weeks set the tone.";
}

export default function Wedding({ today, settings, habits, logs }: Props) {
  const left = diff(today, settings.wedding_date);
  const total = diff(settings.challenge_start, settings.wedding_date) + 1;
  const day = Math.max(0, Math.min(total, diff(settings.challenge_start, today) + 1));
  const pct = Math.round((day / total) * 100);
  const label = settings.goal_label?.trim() ?? "";
  const wedding = !label || /^wedding$/i.test(label);
  const unit = (n: number) => (n === 1 ? "day" : "days");
  const num = left > 0 ? String(left) : left === 0 ? "Today" : String(-left);
  const title = wedding
    ? left > 0 ? `${unit(left)} to get married` : left === 0 ? "is your wedding day" : `${unit(-left)} married`
    : left > 0 ? `${unit(left)} to ${label}` : left === 0 ? `${label} day` : `${unit(-left)} since ${label}`;

  const weeks = Math.floor(left / 7), rest = left % 7;
  const split = left > 7 ? `${plural(weeks, "week")}${rest ? ` ${plural(rest, "day")}` : ""}` : "";

  // Progress since the challenge started, if the habit data was passed in.
  const stats = (() => {
    if (!habits || !logs || !habits.length || day < 1) return null;
    const upto = today < settings.wedding_date ? today : settings.wedding_date;
    const span = daysBetween(settings.challenge_start, upto);
    const all = overall(habits, logs, span);
    return { done: all.pct, perfect: perfectDays(habits, logs, span), week: weekScore(habits, logs, today).pct };
  })();

  const marks = [25, 50, 75];
  return (
    <section className="wedding" aria-live="polite">
      <span className="wdnum">{num}</span>
      <div className="wdtxt">
        <b>{title}</b>
        <span>{longLabel(settings.wedding_date)} · Day {day} of {total}{split ? ` · ${split} to go` : ""}</span>
      </div>
      <div className="wdtrack" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Journey progress">
        <div className="wdbar"><i style={{ width: `${pct}%` }} /></div>
        {marks.map((m) => <span key={m} className={`wdmark${pct >= m ? " hit" : ""}`} style={{ left: `${m}%` }} />)}
        <span className="wdpin" style={{ left: `${Math.min(100, Math.max(0, pct))}%` }} />
      </div>
      <p className="wdphase">{phase(left, pct, label)}</p>
      {stats && (
        <ul className="wdstats" aria-label="Your progress so far">
          <li><b>{stats.done}%</b><span>habits done since start</span></li>
          <li><b>{stats.perfect}</b><span>perfect {stats.perfect === 1 ? "day" : "days"}</span></li>
          <li><b>{stats.week}%</b><span>this week</span></li>
        </ul>
      )}
    </section>
  );
}
