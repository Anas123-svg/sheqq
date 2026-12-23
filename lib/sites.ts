import { z } from "zod";
import { type Check, type DB, type Site, average, overdue, within } from "./store";
import { result } from "./checklists";
import { inRange, type ReportRange } from "./report-dates";

const required = z.string().trim().min(1, "Required");
export const siteForm = z
  .object({
    name: required,
    ref: required,
    lead: required,
    team: z.string().optional(),
    start: required,
    end: required,
    progress: z.number({ error: "Enter a percentage." }).min(0).max(100),
    address: required,
    city: required,
    postcode: required,
  })
  .refine((v) => v.end >= v.start, {
    path: ["end"],
    message: "Choose a date on or after the start date.",
  });

export type SiteFields = z.infer<typeof siteForm>;
export type Pin = { lat: number; lng: number };

export function sitePin({ lat, lng }: Partial<Pin>): Pin | undefined {
  if (lat == null || lng == null || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return;
  return { lat, lng };
}

export function filterSites(sites: Site[], query: string, order: string) {
  const term = query.trim().toLowerCase();
  const code = term.replaceAll(" ", "");
  const rows = sites.filter(
    (s) =>
      [s.name, s.ref, s.lead, s.address, s.city, s.postcode]
        .join(" ")
        .toLowerCase()
        .includes(term) || s.postcode.replaceAll(" ", "").toLowerCase().includes(code),
  );
  if (order === "name") rows.sort((a, b) => a.name.localeCompare(b.name));
  if (order === "progress") rows.sort((a, b) => b.progress - a.progress);
  if (order === "completion") rows.sort((a, b) => a.end.localeCompare(b.end));
  return rows;
}

export function siteRecords(db: DB, id: string) {
  const checks = db.checks
    .filter((c) => c.site === id)
    .sort((a, b) => b.date.localeCompare(a.date));
  const notices = db.notices
    .filter((n) => n.site === id)
    .sort((a, b) => b.date.localeCompare(a.date));
  const visits = db.visits
    .filter((v) => v.site === id && !v.cancelled)
    .sort((a, b) => a.date.localeCompare(b.date));
  const rams = db.rams.filter((r) => r.site === id).sort((a, b) => b.date.localeCompare(a.date));
  return {
    checks,
    inspections: checks.filter((c) => c.kind === "inspections"),
    observations: checks.filter((c) => c.kind === "observations"),
    setup: checks.filter((c) => c.kind === "setup"),
    notices,
    open: notices.filter((n) => n.status !== "Closed").sort((a, b) => a.due.localeCompare(b.due)),
    visits,
    rams,
  };
}

export type SiteRecords = ReturnType<typeof siteRecords>;

export function sitePerformance(inspections: Check[], days: number) {
  const completed = inspections.filter((c) => !c.draft && (!days || within(c.date, days)));
  const points = completed
    .flatMap((c) => {
      const score = result(c.answers);
      return score == null ? [] : [{ id: c.id, date: c.date, score }];
    })
    .reverse();
  return { points, average: average(completed) };
}

export function siteReport(data: SiteRecords, period: number | ReportRange) {
  const inPeriod = (item: { date: string }) =>
    typeof period === "number" ? !period || within(item.date, period) : inRange(item.date, period);
  const completed = data.checks.filter((c) => !c.draft && inPeriod(c));
  const answers = completed.flatMap((c) => c.answers);
  const notices = data.notices.filter(inPeriod);
  const documents = data.rams.filter(inPeriod);
  return {
    inspections: completed.filter((c) => c.kind === "inspections").length,
    observations: completed.filter((c) => c.kind === "observations").length,
    setup: completed.filter((c) => c.kind === "setup").length,
    score: average(completed),
    amber: answers.filter((a) => a.mark === 5).length,
    red: answers.filter((a) => a.mark === 0).length,
    issued: notices.length,
    open: notices.filter((n) => n.status !== "Closed").length,
    overdue: notices.filter(overdue).length,
    documents: documents.length,
    approved: documents.filter((r) => r.status === "Approved").length,
  };
}
