import {
  type Notice,
  type NoticeEvent,
  type Check,
  type Site,
  day,
  fmt,
  overdue,
  within,
} from "./store";
import { modules, questions } from "./checklists";
import { inspectionSections } from "./inspections";

export const noticeViews = [
  ["", "All notices"],
  ["open", "Open actions"],
  ["on-track", "On track"],
  ["overdue", "Overdue"],
  ["review", "In review"],
  ["closed", "Closed"],
] as const;

export const stages = ["Open", "In progress", "In review", "Closed"] as const;
export const defaultNoticeFilters = {
  search: "",
  type: "",
  site: "",
  assigned: "",
  status: "",
  days: 0,
};

export function inView(n: Notice, view: string) {
  switch (view) {
    case "open":
      return n.status !== "Closed";
    case "on-track":
      return n.status !== "Closed" && !overdue(n);
    case "overdue":
      return overdue(n);
    case "review":
      return n.status === "In review";
    case "closed":
      return n.status === "Closed";
    default:
      return true;
  }
}

export function noticeRows(
  notices: Notice[],
  sites: Site[],
  view: string,
  filters = defaultNoticeFilters,
) {
  const projects = new Map(sites.map((s) => [s.id, s]));
  const words = filters.search.trim().toLowerCase().split(/\s+/);
  return notices.flatMap((n) => {
    const site = projects.get(n.site);
    if (!site || !inView(n, view)) return [];
    if (filters.site && filters.site !== n.site) return [];
    if (filters.assigned && filters.assigned !== n.assigned) return [];
    if (filters.status && filters.status !== n.status) return [];
    if (filters.type && filters.type !== n.type) return [];
    if (filters.days && !within(n.date, filters.days)) return [];
    const terms = [
      n.id,
      n.title,
      n.type,
      n.by,
      n.assigned,
      n.status,
      n.contractor,
      n.trade,
      n.issue,
      n.action,
      n.linked,
      site.name,
      site.city,
      site.ref,
      overdue(n) ? "overdue" : "",
    ]
      .join(" ")
      .toLowerCase();
    return words.every((w) => terms.includes(w)) ? [{ n, site }] : [];
  });
}

export function noticeCsv(rows: ReturnType<typeof noticeRows>) {
  return [
    [
      "Reference",
      "Notice",
      "Site",
      "Project number",
      "Type",
      "Assigned to",
      "Team",
      "Trade",
      "Status",
      "Issued",
      "Due date",
      "Overdue",
      "Source",
      "Finding",
      "Corrective action",
      "Resolution",
      "Verified by",
      "Closed",
    ],
    ...rows.map(({ n, site }) => [
      n.id,
      n.title,
      site.name,
      site.ref,
      n.type,
      n.assigned,
      n.contractor,
      n.trade,
      n.status,
      n.date,
      n.due,
      overdue(n) ? "Yes" : "No",
      n.linked,
      n.issue,
      n.action,
      n.resolution,
      n.sign,
      n.closed,
    ]),
  ];
}

export function dueLabel(n: Pick<Notice, "due" | "status" | "closed">) {
  if (n.status === "Closed") return "Closed " + fmt(n.closed, false);
  if (!n.due) return "No due date";
  const diff = Math.round((Date.parse(n.due) - Date.parse(day())) / 86400000);
  if (diff === 0) return "Due today";
  if (diff === 1) return "Due tomorrow";
  const days = Math.abs(diff) + (Math.abs(diff) === 1 ? " day" : " days");
  return diff < 0 ? days + " overdue" : "In " + days;
}

export function noticeFindings(source?: Check) {
  if (!source || source.draft) return [];
  return inspectionSections(source.answers, source.kind).flatMap((s) =>
    s.checks.filter((c) => c.finding),
  );
}
export function sourceName(source: Check, number?: number) {
  const item = number && questions(source.kind)[number - 1];
  return item ? number + ". " + item : modules[source.kind].name;
}

export function findingFields(source?: Check, number?: number) {
  const items = noticeFindings(source);
  const selected = items.find((f) => f.number === number) ?? items[0];
  return {
    linked: source?.id || "",
    sourceCheck: selected?.number,
    title: selected?.name || "",
    issue: selected?.note || "",
    photo: selected?.photo || "",
  };
}

export function newNotice(
  id: string,
  site: Site,
  issuer: string,
  source?: Check,
  number?: number,
): Notice {
  return {
    id,
    site: site.id,
    type: "Improvement",
    assigned: site.lead,
    trade: "",
    contractor: "Internal",
    date: day(),
    due: day(7),
    action: "",
    status: "Open",
    evidence: "",
    resolution: "",
    sign: "",
    closed: "",
    by: issuer,
    ...findingFields(source?.site === site.id && !source.draft ? source : undefined, number),
  };
}

export const noticeRequirements = [
  ["title", "Notice title"],
  ["assigned", "Assigned to"],
  ["contractor", "Subcontractor or internal team"],
  ["due", "Action due date"],
  ["issue", "Defective work or unsafe practice"],
  ["action", "Proposed corrective action"],
] as const;
export function noticeErrors(n: Notice) {
  return noticeRequirements.flatMap(([field, label]) => {
    if (!n[field].trim()) return [{ field, message: "Complete the “" + label + "” field." }];
    if (field === "due" && n.due < n.date)
      return [{ field, message: "Choose a due date on or after " + fmt(n.date) + "." }];
    return [];
  });
}

export function noticeHistory(n: Notice): NoticeEvent[] {
  if (n.history?.length) return n.history;
  // Older demo records only store issue and closure dates.
  const events: NoticeEvent[] = [{ date: n.date, actor: n.by, text: "Notice raised" }];
  if (n.status === "Closed" && n.closed)
    events.unshift({ date: n.closed, actor: n.sign, text: "Notice closed" });
  return events;
}

const transitions = {
  start: { from: ["Open"], to: "In progress", text: "Action started" },
  progress: { from: ["In progress"], to: "In progress", text: "Progress saved" },
  submit: { from: ["Open", "In progress"], to: "In review", text: "Submitted for review" },
  return: { from: ["In review"], to: "In progress", text: "Returned for action" },
  close: { from: ["In review"], to: "Closed", text: "Notice closed" },
  reopen: { from: ["Closed"], to: "Open", text: "Notice reopened" },
} as const;
export type NoticeAction = keyof typeof transitions;

export function actionFeedback(n: Notice) {
  if (n.status !== "In progress" && n.status !== "Open") return;
  return n.history?.find(
    (event) => event.text === transitions.return.text || event.text === transitions.reopen.text,
  );
}

export function editSummary(original: Notice, updated: Notice) {
  const fields = [
    ["site", "site"],
    ["type", "notice type"],
    ["title", "title"],
    ["assigned", "assignee"],
    ["contractor", "team"],
    ["trade", "trade"],
    ["due", "due date"],
    ["issue", "finding"],
    ["photo", "finding photo"],
    ["action", "corrective action"],
  ] as const;
  const changes = fields.filter(([key]) => original[key] !== updated[key]).map(([, name]) => name);
  return changes.length ? "Changed " + changes.join(", ") + "." : "";
}

export function logNotice(
  n: Notice,
  actor: string,
  text: string,
  note?: string,
  isNew = false,
): Notice {
  const event = {
    date: day(),
    time: new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }),
    actor,
    text,
    note: note?.trim(),
  };
  return { ...n, history: [event, ...(isNew ? [] : noticeHistory(n))] };
}
export function changeNotice(
  n: Notice,
  action: NoticeAction,
  actor: string,
  note?: string,
): { record: Notice } | { error: string } {
  const step = transitions[action];
  if (!step.from.some((status) => status === n.status))
    return { error: "This action is unavailable for the current status." };
  if ((action === "submit" || action === "close") && !n.resolution.trim())
    return { error: "Describe the corrective work before submitting it for review." };
  if (action === "close" && !n.sign.trim()) return { error: "Enter the verifier’s full name." };
  const closing = action === "close";
  const logged = logNotice(n, closing ? n.sign.trim() : actor, step.text, note);
  return {
    record: {
      ...logged,
      status: step.to,
      resolution: n.resolution.trim(),
      closed: closing ? day() : "",
      sign: closing ? n.sign.trim() : "",
      signInk: closing ? n.signInk : undefined,
    },
  };
}

export function noticeReport(n: Notice, site: Site, source?: Check) {
  const rows = [
    ["Reference", n.id],
    ["Notice type", n.type],
    ["Title", n.title],
    ["Status", n.status],
    ["Site", site.name + " · " + site.ref],
    ["Issued by", n.by],
    ["Issued", fmt(n.date)],
    ["Due date", fmt(n.due) + (overdue(n) ? " · Overdue" : "")],
    ["Assigned to", n.assigned],
    ["Team", n.contractor],
    ["Trade", n.trade],
    ...(n.linked
      ? [["Linked record", n.linked + (source ? " · " + sourceName(source, n.sourceCheck) : "")]]
      : []),
    ["Finding", n.issue],
    ["Proposed action", n.action],
    ["Corrective work", n.resolution],
    ["Verified by", n.sign],
    ["Closed", fmt(n.closed)],
    ...noticeHistory(n).map((event) => [
      fmt(event.date) + (event.time ? " · " + event.time : ""),
      event.text + " · " + event.actor + (event.note ? "\n" + event.note : ""),
    ]),
  ];
  const images = [
    { src: n.photo, caption: "Finding" },
    { src: n.evidence, caption: "Corrective work" },
  ].filter((i) => i.src);
  return {
    rows,
    images,
    signatures:
      n.signInk?.length && n.status === "Closed" ? { "Verified by": n.signInk } : undefined,
  };
}
