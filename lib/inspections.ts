import { type Answer, type Kind, modules, questions, result } from "./checklists";
import { type Check, type Notice, type Site, day, fmt, pct, within } from "./store";
import { signers, type Signature } from "./signatures";

export type VisitKind = "inspections" | "observations";

export function visitLabels(kind: Kind) {
  const observation = kind === "observations";
  return {
    person: observation ? "Observer" : "Inspector",
    comments: observation ? "Additional observations & comments" : "General comments",
    name: modules[kind].name,
  };
}

export function inspectionIssue(record: Check, draft: boolean) {
  if (!record.date || record.date > day())
    return {
      field: "date",
      message: "Choose a visit date no later than today.",
    };
  if (!record.by.trim())
    return {
      field: "by",
      message: "Enter the " + visitLabels(record.kind).person.toLowerCase() + "’s name.",
    };
  if (!record.lead.trim()) return { field: "lead", message: "Enter the person in control." };
  if (draft) return;
  const first = record.answers.findIndex((a) => a.mark == null);
  if (first >= 0) {
    const count = record.answers.filter((a) => a.mark == null).length;
    return {
      field: "answer-" + first,
      message:
        count === 1
          ? "Complete the last check before submitting."
          : "Complete the remaining " + count + " checks before submitting.",
    };
  }
  for (const { role, name } of signers) {
    if (!record[name].trim())
      return { field: name, message: "Enter the full name for " + role + "." };
  }
}

export function inspectionStats(answers: Answer[]) {
  return {
    score: result(answers),
    answered: answers.filter((a) => a.mark != null).length,
    amber: answers.filter((a) => a.mark === 5).length,
    red: answers.filter((a) => a.mark === 0).length,
  };
}

export function scoreTone(score: number | null) {
  return score == null ? "muted" : score >= 90 ? "green" : score >= 75 ? "amber" : "red";
}

export function inspectionSections(answers: Answer[], kind: Kind = "inspections") {
  let offset = 0;
  return modules[kind].sections.map(([title, items], index) => {
    const checks = items.map((name) => {
      const answer = answers[offset] || {};
      return {
        name,
        number: ++offset,
        ...answer,
        finding: answer.mark === 0 || answer.mark === 5,
      };
    });
    return { index, title, checks, ...inspectionStats(checks) };
  });
}

export type InspectionSection = ReturnType<typeof inspectionSections>[number];
export const inspectionResults = [
  "All checks",
  "Findings",
  "Red",
  "Amber",
  "Green",
  "N/A",
  "Unanswered",
  "With photos",
] as const;
export type InspectionResult = (typeof inspectionResults)[number];

export function markLabel(mark: Answer["mark"]) {
  if (mark == null) return "Unanswered";
  return mark === -1 ? "N/A" : mark === 0 ? "Red" : mark === 5 ? "Amber" : "Green";
}

export function observationLabel(mark: Answer["mark"]) {
  if (mark === 10) return "Yes";
  if (mark === 0 || mark === 5) return "No · " + markLabel(mark);
  return markLabel(mark);
}

export function matchChecks(
  sections: InspectionSection[],
  query: string,
  filter: InspectionResult,
  searchNotes = true,
) {
  const words = query.trim().toLowerCase().split(/\s+/);
  return sections.flatMap((section) => {
    const visible = section.checks.filter((check) => {
      if (filter === "Findings" && !check.finding) return false;
      if (filter === "With photos" && !check.photo) return false;
      if (
        filter !== "All checks" &&
        filter !== "Findings" &&
        filter !== "With photos" &&
        filter !== markLabel(check.mark)
      )
        return false;
      const fields = [
        section.title,
        check.name,
        searchNotes ? check.note : "",
        String(check.number).padStart(2, "0"),
      ]
        .join(" ")
        .toLowerCase();
      return words.every((word) => fields.includes(word));
    });
    return visible.length ? [{ ...section, visible }] : [];
  });
}

export function inspectionReport(record: Check, site: Site, linked: Notice[]) {
  const stats = inspectionStats(record.answers);
  const labels = visitLabels(record.kind);
  const rows = [
    ["Project", site.name + " · " + site.ref],
    ["Address", site.address + ", " + site.city + " " + site.postcode],
    ["Visit date", fmt(record.date)],
    [labels.person, record.by],
    ["Person in control", record.lead],
    ["In attendance", record.present],
    [record.draft ? "Current score" : "Score", pct(stats.score)],
    ["Checks answered", stats.answered + " / " + record.answers.length],
    ["Findings", stats.red + " red · " + stats.amber + " amber"],
  ];
  const images: { src: string; caption: string }[] = [];
  for (const section of inspectionSections(record.answers, record.kind)) {
    rows.push([section.index + 1 + ". " + section.title, "Section score " + pct(section.score)]);
    for (const check of section.checks) {
      const caption = check.number + ". " + check.name;
      if (check.photo) images.push({ src: check.photo, caption });
      const value = check.mark != null && check.mark >= 0 ? " · " + check.mark : "";
      const label =
        record.kind === "observations" ? observationLabel(check.mark) : markLabel(check.mark);
      rows.push([
        caption,
        [label + value, check.note, check.photo && "Photo " + images.length]
          .filter(Boolean)
          .join("\n"),
      ]);
    }
  }
  if (record.photo) images.push({ src: record.photo, caption: "Visit evidence" });
  rows.push(
    [labels.comments, record.notes],
    ["Advisory", record.advice],
    ...signers.map(({ role, name }) => [role, record[name]]),
    ...linked.map((n) => [
      n.id + " · " + n.status,
      n.title + "\n" + n.assigned + " · Due " + fmt(n.due),
    ]),
  );
  const signatures: Record<string, Signature> = {};
  for (const { role, ink } of signers) {
    const strokes = record[ink];
    if (strokes?.length) signatures[role] = strokes;
  }
  return { rows, images, signatures };
}

export const emptyFilters = {
  search: "",
  days: 0,
  site: "",
  inspector: "",
  finding: "",
  topic: "",
};

export const observationTopics = questions("observations");

export function registerEntry(record: Check, site: Site) {
  const findings =
    record.kind === "observations"
      ? record.answers
          .flatMap((a, i) =>
            a.mark === 0 || a.mark === 5 ? [{ name: observationTopics[i], mark: a.mark }] : [],
          )
          .sort((a, b) => a.mark - b.mark)
      : [];
  return { record, site, ...inspectionStats(record.answers), findings };
}

export function registerRows(
  checks: Check[],
  sites: Site[],
  filters: typeof emptyFilters,
  kind: VisitKind = "inspections",
) {
  const projects = new Map(sites.map((s) => [s.id, s]));
  const words = filters.search.trim().toLowerCase().split(/\s+/);
  return checks.flatMap((record) => {
    if (record.kind !== kind) return [];
    const site = projects.get(record.site);
    if (!site || (filters.site && filters.site !== record.site)) return [];
    if (filters.inspector && record.by !== filters.inspector) return [];
    if (filters.days && !within(record.date, filters.days)) return [];
    const row = registerEntry(record, site);
    const { findings, red, amber } = row;
    const fields = [
      record.id,
      site.name,
      site.city,
      site.ref,
      record.by,
      record.lead,
      ...(kind === "observations"
        ? [
            record.notes,
            record.advice,
            record.present,
            ...record.answers.map((a) => a.note),
            ...findings.map((f) => f.name),
          ]
        : []),
    ]
      .join(" ")
      .toLowerCase();
    if (!words.every((word) => fields.includes(word))) return [];
    if (filters.finding === "red" && !red) return [];
    if (filters.finding === "amber" && !amber) return [];
    if (filters.finding === "none" && (record.draft || red || amber)) return [];
    // Lead with the matching finding, even when another check is more severe.
    if (
      kind === "observations" &&
      (filters.topic || filters.finding === "red" || filters.finding === "amber")
    ) {
      const index = findings.findIndex(
        (f) =>
          (!filters.topic || f.name === filters.topic) &&
          (!filters.finding || filters.finding === markLabel(f.mark).toLowerCase()),
      );
      if (index < 0) return [];
      if (index > 0) findings.unshift(...findings.splice(index, 1));
    }
    return [row];
  });
}
export type InspectionRow = ReturnType<typeof registerRows>[number];
