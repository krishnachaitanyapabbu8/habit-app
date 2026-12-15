import type { Insight } from "@/lib/coach";

const ICON = { good: "✓", warn: "!", info: "i" } as const;

/** A few rule-based tips from the user's own data. Pure display: the rules live in lib/coach.ts. */
export default function CoachCard({ insights, onEdit }: { insights: Insight[]; onEdit: () => void }) {
  if (!insights.length) return null;
  return (
    <section className="stack" aria-label="Coach">
      <h2>Coach</h2>
      {insights.map((x) => (
        <div key={x.id} className={`tip2 ${x.tone}`}>
          <span className="tipicon" aria-hidden="true">{ICON[x.tone]}</span>
          <div>
            <b>{x.title}</b>
            <p>{x.body}</p>
            {x.action === "edit" && <button type="button" className="link" onClick={onEdit}>Edit habits</button>}
          </div>
        </div>
      ))}
    </section>
  );
}
