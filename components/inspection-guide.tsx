"use client";

import {
  ArrowDown,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  FileText,
  PenLine,
} from "lucide-react";
import { type Check } from "@/lib/store";
import { type InspectionSection, visitLabels } from "@/lib/inspections";
import { inspectionMetrics, MarkTotals, ScoreRing } from "./inspection-metrics";
import { signers } from "@/lib/signatures";

export function InspectionGuide({
  record,
  sections,
  jump,
  next,
  current,
}: {
  record: Check;
  sections: InspectionSection[];
  jump: (target: string) => void;
  next: () => void;
  current: string;
}) {
  const { answered, score, totals } = inspectionMetrics(record);
  const { name } = visitLabels(record.kind);
  const count = record.answers.length;
  const signed = signers.filter((s) => record[s.name].trim()).length;
  const links = [
    { id: "visit", title: "Visit details", icon: <ClipboardList /> },
    ...sections.map((s) => ({
      id: "section-" + s.index,
      title: s.title,
      icon:
        s.answered === s.checks.length ? (
          <CheckCircle2 className="pos" />
        ) : (
          <span>{s.index + 1}</span>
        ),
      progress: s.answered + "/" + s.checks.length,
    })),
    { id: "comments", title: "Notes & evidence", icon: <FileText /> },
    {
      id: "signoff",
      title: "Sign-off",
      icon: <PenLine />,
      progress: signed + "/2",
    },
  ];
  const done = count === answered;
  return (
    <aside className="editor-guide card">
      <div className="editor-summary">
        <h2>{name} progress</h2>
        <div className="editor-metrics">
          <ScoreRing score={score} />
          <div className="editor-answered">
            <small>Checks answered</small>
            <b>
              {answered} <span>/ {count}</span>
            </b>
            <div className="track">
              <span style={{ width: (answered / count) * 100 + "%" }} />
            </div>
          </div>
        </div>
        <MarkTotals totals={totals} className="editor-totals" />
      </div>
      <nav aria-label={name + " sections"}>
        {links.map((link) => (
          <button
            key={link.id}
            type="button"
            aria-current={current === link.id ? "location" : undefined}
            onClick={() => jump(link.id)}
          >
            {link.icon}
            {link.title}
            {"progress" in link && <small>{link.progress}</small>}
          </button>
        ))}
      </nav>
      <div className="editor-quick">
        <label>
          <span>Jump to section</span>
          <ChevronDown />
          <select aria-label="Jump to section" value="" onChange={(e) => jump(e.target.value)}>
            <option value="" disabled>
              Jump to section
            </option>
            {links.map((link) => (
              <option key={link.id} value={link.id}>
                {link.title}
                {"progress" in link ? " · " + link.progress : ""}
              </option>
            ))}
          </select>
        </label>
        <button type="button" onClick={done ? () => jump("signoff") : next}>
          {done ? "Go to sign-off" : "Next unanswered check"}
          <ArrowDown />
        </button>
      </div>
    </aside>
  );
}
