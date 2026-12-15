import type { Settings } from "@/lib/habits";

export default function VisionCard({ settings, ready, onSetup }: { settings: Settings; ready: boolean; onSetup: () => void }) {
  const goals = settings.goals.filter((g) => g.trim());
  if (!settings.vision && !settings.identity && !goals.length) {
    return ready ? (
      <button type="button" className="card vision empty" onClick={onSetup}>
        <b>Set your vision</b>
        <span>Who do you want to be by the wedding, and what 2–3 goals get you there?</span>
      </button>
    ) : null;
  }
  return (
    <details className="card vision" aria-label="Vision and goals">
      <summary>
        <span className="ident">{settings.identity ? `I am ${settings.identity.replace(/^i am\s+/i, "")}` : "Vision and goals"}</span>
      </summary>
      {settings.vision && <p className="vtext">{settings.vision}</p>}
      {goals.length > 0 && (
        <ol className="goals">{goals.map((g, i) => <li key={i}>{g}</li>)}</ol>
      )}
    </details>
  );
}
