"use client";
import { ArrowDown, ChevronRight, CheckCircle2, ListChecks } from "lucide-react";
import { modules, type Answer } from "@/lib/checklists";
import { inspectionStats } from "@/lib/inspections";
import { pct } from "@/lib/store";
import { Card } from "./ui";

export function goToCheck(target: string) {
  const element = document.getElementById(target);
  if (!element) return;
  const group = element.closest("details");
  if (group) group.open = true;
  const control = element.querySelector<HTMLElement>("summary, button, textarea, input, select");
  control?.focus({ preventScroll: true });
  element.scrollIntoView({ block: "start" });
}

export function InspectionGuide({
  answers,
  edit,
  findingsOnly,
  setFindingsOnly,
}: {
  answers: Answer[];
  edit: boolean;
  findingsOnly: boolean;
  setFindingsOnly: (enabled: boolean) => void;
}) {
  const { red, amber, score, answered } = inspectionStats(answers);
  const next = answers.findIndex((a) => a.mark == null);
  const sections = modules.inspections.sections.map(([title, items], index, all) => {
    const offset = all.slice(0, index).reduce((total, group) => total + group[1].length, 0);
    const stats = inspectionStats(answers.slice(offset, offset + items.length));
    return {
      title,
      index,
      count: stats.answered,
      length: items.length,
      findings: stats.red + stats.amber,
    };
  });
  return (
    <aside className="inspectionguide">
      <Card title={edit ? "Inspection progress" : "Inspection summary"}>
        <div className="progressbody">
          <div className="between">
            <span>Checks answered</span>
            <b>
              {answered} / {answers.length}
            </b>
          </div>
          <div className="track">
            <span style={{ width: (answered / answers.length) * 100 + "%" }} />
          </div>
          <div className="between">
            <span>{answered === answers.length ? "Score" : "Current score"}</span>
            <strong>{pct(score)}</strong>
          </div>
          <div className="findingpair">
            <span className="red">
              <i />
              {red} red
            </span>
            <span className="amber">
              <i />
              {amber} amber
            </span>
          </div>
          {!edit && red + amber > 0 && (
            <label className="onlyfindings">
              <input
                type="checkbox"
                checked={findingsOnly}
                onChange={(e) => setFindingsOnly(e.target.checked)}
              />
              Show findings only
            </label>
          )}
        </div>
        <select
          className="guideselect"
          aria-label="Jump to section"
          value=""
          onChange={(e) => goToCheck(e.target.value)}
        >
          <option value="" disabled>
            Jump to section
          </option>
          {sections
            .filter((s) => !findingsOnly || s.findings)
            .map((s) => (
              <option key={s.index} value={"section-" + s.index}>
                {s.index + 1}. {s.title}
              </option>
            ))}
          <option value="signoff">Notes & sign-off</option>
        </select>
        <nav aria-label="Checklist sections" className="guidechapters">
          {sections.map(({ title, index, count, length, findings }) => {
            if (findingsOnly && !findings) return null;
            return (
              <button key={title} type="button" onClick={() => goToCheck("section-" + index)}>
                {count === length ? <CheckCircle2 className="pos" /> : <span>{index + 1}</span>}
                {title}
                <small>{findingsOnly ? findings : count + "/" + length}</small>
              </button>
            );
          })}
          <button type="button" onClick={() => goToCheck("signoff")}>
            <ListChecks />
            Notes & sign-off
            <ChevronRight />
          </button>
        </nav>
        {edit && (
          <button
            type="button"
            className="donutfoot"
            onClick={() => goToCheck(next === -1 ? "signoff" : "answer-" + next)}
          >
            {next === -1 ? "Go to sign-off" : "Next unanswered check"}
            <ArrowDown />
          </button>
        )}
      </Card>
    </aside>
  );
}
