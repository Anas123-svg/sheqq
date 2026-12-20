import { type Answer, result } from "./checklists";
import { type Check, type Site, within } from "./store";

export function inspectionStats(answers: Answer[]) {
  return {
    score: result(answers),
    answered: answers.filter((a) => a.mark != null).length,
    amber: answers.filter((a) => a.mark === 5).length,
    red: answers.filter((a) => a.mark === 0).length,
  };
}

export const emptyFilters = { search: "", days: 0, site: "", inspector: "", finding: "" };

export function registerRows(checks: Check[], sites: Site[], filters: typeof emptyFilters) {
  const projects = new Map(sites.map((s) => [s.id, s]));
  const words = filters.search.trim().toLowerCase().split(/\s+/);
  return checks.flatMap((record) => {
    if (record.kind !== "inspections") return [];
    const site = projects.get(record.site);
    if (!site || (filters.site && filters.site !== record.site)) return [];
    if (filters.inspector && record.by !== filters.inspector) return [];
    if (filters.days && !within(record.date, filters.days)) return [];
    const fields = [record.id, site.name, site.city, site.ref, record.by, record.lead]
      .join(" ")
      .toLowerCase();
    if (!words.every((word) => fields.includes(word))) return [];
    const stats = inspectionStats(record.answers);
    if (filters.finding === "red" && !stats.red) return [];
    if (filters.finding === "amber" && !stats.amber) return [];
    if (filters.finding === "none" && (record.draft || stats.red || stats.amber)) return [];
    return [{ record, site, ...stats }];
  });
}
export type InspectionRow = ReturnType<typeof registerRows>[number];
