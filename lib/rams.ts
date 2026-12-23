import { day, fmt, templates, draftText, type Rams, type Site } from "./store";
import type { Signature } from "./signatures";

export const sections = [
  ["scope", "Scope of work", "Define the work area, activities, boundaries and people involved."],
  [
    "risks",
    "Risk assessment",
    "Record hazards, who may be affected, controls and remaining risks.",
  ],
  ["method", "Method statement", "Describe the proposed work sequence, supervision and handover."],
  ["ppe", "PPE & equipment", "List task-specific protection, equipment and inspection needs."],
  [
    "emergency",
    "Emergency arrangements",
    "Record contacts, access, assembly point and rescue arrangements.",
  ],
] as const;
export type Section = (typeof sections)[number][0];
export type RamsText = Pick<Rams, Section>;
export type Version = Omit<Rams, "history" | "revisions">;
export const sectionKeys = sections.map(([key]) => key);
export const missing = (doc: RamsText) => sectionKeys.filter((key) => !doc[key].trim());
export const categoryOf = (doc: Version) =>
  doc.category || templates.find(([name]) => doc.title === name)?.[0] || "General works";

export function startDocument(
  id: string,
  site: Site,
  author: string,
  template?: number,
  copy?: Rams,
): Rams {
  const preset = template !== undefined && templates[template] ? templates[template][0] : "";
  return {
    id,
    site: site.id,
    by: author,
    date: day(),
    version: 1,
    status: "Draft",
    history: [],
    sign: "",
    category: copy ? categoryOf(copy) : preset || "General works",
    contractor: copy?.contractor ?? "",
    title: copy ? copy.title + " (copy)" : preset,
    scope: copy?.scope || "",
    risks: copy?.risks || "",
    method: copy?.method || "",
    ppe: copy?.ppe || "",
    emergency: copy?.emergency || "",
    ...(preset ? draftText(template!, site, preset) : {}),
    ...(copy ? { brief: copy.brief, conditions: copy.conditions, generator: copy.generator } : {}),
  };
}

export function revision({ history, revisions, ...previous }: Rams): Rams {
  return {
    ...previous,
    history,
    revisions: [previous, ...(revisions || [])],
    version: previous.version + 1,
    status: "Draft",
    sign: "",
    signInk: undefined,
  };
}

// Status changes apply to the current version. Only saving an edit creates a new version.
export function recordChange(
  doc: Rams,
  status: Rams["status"],
  actor: string,
  review?: { name: string; ink: Signature; note: string },
): Rams {
  const sign = status === "Approved" ? review?.name.trim() || "" : "";
  if (!doc.title.trim() || !doc.site) throw new Error("Enter a document title and select a site.");
  if (status !== "Draft" && missing(doc).length)
    throw new Error("Complete all five sections before review.");
  if (
    status === "Approved" &&
    (doc.status !== "In review" || sign.split(/\s+/).filter(Boolean).length < 2)
  )
    throw new Error("Enter the reviewer's full name.");
  const note = review?.note.trim();
  const entry = [fmt(day()), "v" + doc.version, status, sign || actor].join(" · ");
  return {
    ...doc,
    title: doc.title.trim(),
    contractor: doc.contractor.trim(),
    status,
    sign,
    signInk: sign && review?.ink.length ? review.ink : undefined,
    date: day(),
    history: [note ? entry + "\n" + note : entry, ...doc.history],
  };
}

export const blankFilters = { search: "", status: "", site: "", category: "", days: 0 };
export function filterDocuments(documents: Rams[], sites: Site[], filters: typeof blankFilters) {
  const query = filters.search.trim().toLowerCase();
  const start = day(1 - filters.days);
  const projects = new Map(sites.map((s) => [s.id, s]));
  return documents.flatMap((doc) => {
    const site = projects.get(doc.site);
    if (
      !site ||
      (filters.site && doc.site !== filters.site) ||
      (filters.status && doc.status !== filters.status) ||
      (filters.category && categoryOf(doc) !== filters.category) ||
      (filters.days && doc.date < start) ||
      ![
        doc.id,
        doc.title,
        categoryOf(doc),
        doc.contractor,
        doc.by,
        doc.sign,
        site.ref,
        site.name,
        site.city,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query)
    )
      return [];
    return [{ doc, site }];
  });
}

export function ramsCsv(rows: ReturnType<typeof filterDocuments>) {
  return [
    [
      "Reference",
      "Version",
      "Document",
      "Category",
      "Site",
      "Contractor",
      "Author",
      "Updated",
      "Status",
      "Reviewed by",
    ],
    ...rows.map(({ doc: d, site }) => [
      d.id,
      d.version,
      d.title,
      categoryOf(d),
      site.name,
      d.contractor,
      d.by,
      d.date,
      d.status,
      d.sign,
    ]),
  ];
}

export function documentRows(doc: Version, site: Site): string[][] {
  return [
    ["Reference", doc.id + " · v" + doc.version],
    ["Project site", site.name + " · " + site.ref + " · " + site.city],
    ["Work category", categoryOf(doc)],
    ["Contractor", doc.contractor || "—"],
    ["Author", doc.by],
    ["Last updated", fmt(doc.date)],
    ["Status", doc.status],
    ...(doc.generator ? [["Draft assistance", doc.generator]] : []),
    ...sections.map(([key, label]) => [label, doc[key].trim() || "Pending"]),
    ["Reviewed by", doc.sign || "Pending"],
  ];
}
