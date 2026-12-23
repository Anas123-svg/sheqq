import { modules, type Kind } from "./checklists";
import {
  type Check,
  type DB,
  type Notice,
  type Site,
  average,
  fmt,
  day,
  pct,
  overdue,
} from "./store";
import { inspectionStats } from "./inspections";
import {
  type ReportRange,
  inRange,
  monthName,
  monthEnd,
  shiftMonth,
  rangeLabel,
} from "./report-dates";

export const reportViews = [
  "Summary",
  "All reports",
  "Site performance",
  "Person in control",
  "Monthly",
] as const;
export type ReportView = (typeof reportViews)[number];
export type GroupView = Exclude<ReportView, "Summary" | "All reports">;
export type ReportFilters = { site: string; person: string; kind: Kind | "" };
export const defaultFilters: ReportFilters = { site: "", person: "", kind: "" };
export type RegisterFilters = { query: string; finding: string; hidden: string[] };
export const defaultRegister: RegisterFilters = { query: "", finding: "", hidden: [] };
export type DataTable = { headers: string[]; rows: string[][] };

function row(c: Check, site: Site) {
  return { check: c, site, ...inspectionStats(c.answers) };
}
export type ReportRow = ReturnType<typeof row>;

export const reportColumns = [
  ["Ref", ({ check }) => check.id],
  ["Report date", ({ check }) => check.date],
  ["Site", ({ site }) => site.name],
  ["Type", ({ check }) => modules[check.kind].name],
  ["Amber", ({ amber }) => String(amber)],
  ["Red", ({ red }) => String(red)],
  ["Score", ({ score }) => pct(score)],
  ["Person in control", ({ check }) => check.lead],
  ["Inspector", ({ check }) => check.by],
] as const satisfies readonly [string, (r: ReportRow) => string][];

export function registerRows(records: ReportRow[], { query, finding }: RegisterFilters) {
  const words = query.trim().toLowerCase().split(/\s+/);
  return records.filter((r) => {
    if ((finding === "Red" && !r.red) || (finding === "Amber" && !r.amber)) return false;
    const text = [
      ...reportColumns.map(([, value]) => value(r)),
      fmt(r.check.date),
      r.site.ref,
      r.site.city,
    ]
      .join(" ")
      .toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

function totals(records: ReportRow[]) {
  return {
    score: average(records.map((r) => r.check)),
    red: records.reduce((sum, r) => sum + r.red, 0),
    amber: records.reduce((sum, r) => sum + r.amber, 0),
    inspections: records.filter((r) => r.check.kind === "inspections").length,
    observations: records.filter((r) => r.check.kind === "observations").length,
    setup: records.filter((r) => r.check.kind === "setup").length,
  };
}

export function reportData(
  db: Pick<DB, "sites" | "checks" | "notices">,
  range: ReportRange,
  filters: ReportFilters,
) {
  const { site, person, kind } = filters;
  const sites = db.sites.filter((s) => (site ? s.id === site : !s.archived));
  const projects = new Map(sites.map((s) => [s.id, s]));
  const completed = db.checks.filter(
    (c) => !c.draft && projects.has(c.site) && (!kind || c.kind === kind),
  );
  const links = new Map(completed.map((c) => [c.id, c.site]));
  const records = completed
    .filter((c) => inRange(c.date, range) && (!person || c.lead === person))
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((c) => row(c, projects.get(c.site)!));
  // A notice is dated by issue and attributed to its assignee, even if the source visit is older.
  const notices = db.notices
    .filter(
      (n) =>
        projects.has(n.site) &&
        inRange(n.date, range) &&
        (!person || n.assigned === person) &&
        (!kind || links.get(n.linked) === n.site),
    )
    .sort((a, b) => a.due.localeCompare(b.due));
  const open = notices.filter((n) => n.status !== "Closed");
  const late = open.filter(overdue);
  const scope = site ? projects.get(site)?.name || "Unknown site" : "All active sites";
  const caption = [scope, kind && modules[kind].name, person].filter(Boolean).join(" · ");
  return {
    range,
    filters,
    sites,
    projects,
    records,
    notices,
    open,
    late,
    caption,
    ...totals(records),
  };
}
export type Report = ReturnType<typeof reportData>;

export function monthRange(range: ReportRange, key: string) {
  const first = key + "-01",
    last = monthEnd(key);
  return { from: range.from > first ? range.from : first, to: range.to < last ? range.to : last };
}

export function breakdown(report: Report, view: GroupView) {
  const monthly = view === "Monthly",
    bySite = view === "Site performance";
  const groups = new Map<string, { records: ReportRow[]; actions: Notice[] }>();
  function group(key: string) {
    if (!groups.has(key)) groups.set(key, { records: [], actions: [] });
    return groups.get(key)!;
  }
  if (bySite) report.sites.forEach((s) => group(s.id));
  for (const r of report.records) {
    const c = r.check;
    group(monthly ? c.date.slice(0, 7) : bySite ? c.site : c.lead).records.push(r);
  }
  for (const n of report.open) {
    group(monthly ? n.date.slice(0, 7) : bySite ? n.site : n.assigned).actions.push(n);
  }
  return Array.from(groups, ([key, { records, actions }]) => {
    const site = bySite ? report.projects.get(key) : undefined;
    const name = monthly ? monthName(key) : site?.name || key;
    return { key, site, name, count: records.length, actions, ...totals(records) };
  }).sort((a, b) =>
    monthly
      ? b.key.localeCompare(a.key)
      : (b.score ?? -1) - (a.score ?? -1) || b.count - a.count || a.name.localeCompare(b.name),
  );
}
export type GroupRow = ReturnType<typeof breakdown>[number];

export function summaryTable(r: Report): DataTable {
  return {
    headers: ["Measure", "Result"],
    rows: [
      ["Scope", r.caption],
      ["Reporting period", rangeLabel(r.range)],
      ["Completed records", String(r.records.length)],
      ["Average inspection score", pct(r.score)],
      ["Inspections", String(r.inspections)],
      ["Observations", String(r.observations)],
      ["Site setup checks", String(r.setup)],
      ["Red findings", String(r.red)],
      ["Amber findings", String(r.amber)],
      ["Notices issued", String(r.notices.length)],
      ["Open notices", String(r.open.length)],
      ["Overdue actions", String(r.late.length)],
    ],
  };
}
export function registerTable(records: ReportRow[], hidden: string[] = []): DataTable {
  const visible = reportColumns.filter(([name]) => !hidden.includes(name));
  return {
    headers: visible.map(([name]) => name),
    rows: records.map((r) => visible.map(([, get]) => get(r))),
  };
}
export function groupTable(rows: GroupRow[], view: GroupView): DataTable {
  return {
    headers: [
      view === "Monthly" ? "Month" : view === "Site performance" ? "Site" : "Person",
      "Records",
      "Inspection score",
      "Amber",
      "Red",
      "Open actions",
    ],
    rows: rows.map((r) => [
      r.name,
      String(r.count),
      pct(r.score),
      String(r.amber),
      String(r.red),
      String(r.actions.length),
    ]),
  };
}
export function viewTable(r: Report, view: ReportView, filters: RegisterFilters): DataTable {
  if (view === "Summary") return summaryTable(r);
  if (view === "All reports")
    return registerTable(registerRows(r.records, filters), filters.hidden);
  return groupTable(breakdown(r, view), view);
}

// Keep empty intervals visible, including those before the first recorded visit.
export function activity(r: Report) {
  const { from, to } = r.range;
  const days = Math.round((Date.parse(to) - Date.parse(from)) / 86400000) + 1;
  const months =
    (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 +
    Number(to.slice(5, 7)) -
    Number(from.slice(5, 7)) +
    1;
  const monthly = days > 100;
  const step = monthly ? Math.ceil(months / 12) : Math.ceil(days / 14);
  const buckets = [];
  for (let i = 0; i < (monthly ? months : days); i += step) {
    const begin = monthly ? shiftMonth(from.slice(0, 7), i) + "-01" : day(i, from);
    const end = monthly ? monthEnd(shiftMonth(begin.slice(0, 7), step - 1)) : day(step - 1, begin);
    const range = { from: begin < from ? from : begin, to: end > to ? to : end };
    const rows = r.records.filter((row) => inRange(row.check.date, range));
    const label = monthly
      ? new Date(begin + "T12:00:00").toLocaleDateString("en-GB", {
          month: "short",
          ...(months > 12 ? { year: "2-digit" } : {}),
        })
      : fmt(begin, false);
    buckets.push({ range, label, count: rows.length, ...totals(rows) });
  }
  return buckets;
}
