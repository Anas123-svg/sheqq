import { scoreTone, inspectionStats } from "@/lib/inspections";
import { pct, type Check } from "@/lib/store";

export function inspectionMetrics(record: Check) {
  const { score, answered, amber, red } = inspectionStats(record.answers);
  const na = record.answers.filter((a) => a.mark === -1).length;
  const totals = [
    {
      label: record.kind === "observations" ? "Yes" : "Green",
      tone: "green",
      count: answered - amber - red - na,
    },
    { label: "Amber", tone: "amber", count: amber },
    { label: "Red", tone: "red", count: red },
    ...(record.kind === "observations" ? [] : [{ label: "N/A", tone: "muted", count: na }]),
  ];
  return { score, answered, totals };
}

export function ScoreRing({ score, label = "Score" }: { score: number | null; label?: string }) {
  return (
    <div className={"visit-ring " + scoreTone(score)}>
      <svg viewBox="0 0 100 100" aria-hidden>
        <circle cx="50" cy="50" r="45" />
        {!!score && (
          <circle cx="50" cy="50" r="45" pathLength="100" strokeDasharray={score + " 100"} />
        )}
      </svg>
      <strong>{pct(score)}</strong>
      <span>{label}</span>
    </div>
  );
}

export function MarkTotals({
  totals,
  className,
}: {
  totals: ReturnType<typeof inspectionMetrics>["totals"];
  className?: string;
}) {
  return (
    <dl className={className}>
      {totals.map(({ label, tone, count }) => (
        <div key={label} className={tone}>
          <dt>{label}</dt>
          <dd>{count}</dd>
        </div>
      ))}
    </dl>
  );
}
