import { create } from "zustand";
import { persist } from "zustand/middleware";
import { Answer, Kind, questions, modules, result } from "./checklists";
import type { Signature } from "./signatures";

export const dateKey = (d: Date) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
export function day(n = 0, from?: string) {
  const d = from ? new Date(from + "T12:00:00") : new Date();
  d.setDate(d.getDate() + n);
  return dateKey(d);
}
export const fmt = (s: string, year = true) =>
  s
    ? new Date(s + "T12:00:00").toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: year ? "numeric" : undefined,
      })
    : "—";
export const pct = (n: number | null) => (n === null ? "—" : n + "%");
export type Site = {
  id: string;
  name: string;
  ref: string;
  address: string;
  city: string;
  postcode: string;
  lead: string;
  team: string;
  progress: number;
  start: string;
  end: string;
  archived: boolean;
  photo: string;
  lat?: number;
  lng?: number;
  art: number;
};
export type Visit = {
  id: string;
  date: string;
  by: string;
  site: string;
  cancelled: boolean;
};
export type Check = {
  id: string;
  visit?: string;
  site: string;
  kind: Kind;
  date: string;
  by: string;
  lead: string;
  present: string;
  answers: Answer[];
  notes: string;
  advice: string;
  sign: string;
  manager: string;
  signInk?: Signature;
  managerInk?: Signature;
  draft: boolean;
  photo: string;
};
export type NoticeEvent = {
  date: string;
  time?: string;
  actor: string;
  text: string;
  note?: string;
};
export type Notice = {
  id: string;
  site: string;
  date: string;
  title: string;
  type: "Improvement" | "Prohibition";
  assigned: string;
  trade: string;
  contractor: string;
  issue: string;
  action: string;
  due: string;
  photo: string;
  evidence: string;
  resolution: string;
  status: "Open" | "In progress" | "In review" | "Closed";
  linked: string;
  sourceCheck?: number;
  closed: string;
  sign: string;
  signInk?: Signature;
  history?: NoticeEvent[];
  by: string;
};
export type Rams = {
  id: string;
  site: string;
  title: string;
  by: string;
  contractor: string;
  date: string;
  status: "Draft" | "In review" | "Approved";
  scope: string;
  risks: string;
  method: string;
  ppe: string;
  emergency: string;
  sign: string;
  version: number;
  history: string[];
  category?: string;
  brief?: string;
  conditions?: string[];
  generator?: "Browser AI" | "Local demo";
  signInk?: Signature;
  revisions?: Omit<Rams, "revisions" | "history">[];
};
export type Profile = {
  name: string;
  role: string;
  company: string;
  email: string;
};
export type Activity = {
  text: string;
  date: string;
  path: string;
  site: string;
  actor?: string;
  time?: string;
};
// Historical totals for categories without an editor in this demo.
export const otherCategories = [
  "Quality Assurance",
  "Environmental",
  "Document Control",
  "Temporary Works",
  "Commercial Checklist",
] as const;
export type CategorySummary = {
  category: (typeof otherCategories)[number];
  date: string;
  site: string;
  count: number;
  green: number;
  amber: number;
  red: number;
};
export type DB = {
  visits: Visit[];
  sites: Site[];
  checks: Check[];
  notices: Notice[];
  rams: Rams[];
  profile: Profile;
  activities: Activity[];
  summaries: CategorySummary[];
};
export const templates = [
  [
    "Internal fit-out",
    "Reception, meeting rooms and internal finishes",
    "Shared access, material movements, dust and noise",
    "Room survey, fit-out, finishes and phased handover",
  ],
  [
    "External decorating",
    "Courtyard elevations and entrance canopy",
    "Height, public access and changing weather",
    "Survey, surface preparation, decoration and handover",
  ],
  [
    "Floor replacement",
    "Ground-floor corridors and lift lobby",
    "Occupied corridors and changes in floor level",
    "Survey, removal, installation and handover",
  ],
  [
    "Electrical installation",
    "Office lighting upgrade",
    "Existing services and shared work areas",
    "Survey, installation, testing and handover",
  ],
  [
    "Roof refurbishment",
    "Roof covering and perimeter works",
    "Roof access, fragile areas and weather exposure",
    "Survey, roof works, finishes and handover",
  ],
];
export function draftText(t: number, site: Site, activity: string) {
  const info = templates[t];
  return {
    scope:
      activity +
      " at " +
      site.name +
      ", " +
      site.city +
      ". " +
      info[1] +
      ". Site contact: " +
      site.lead +
      ".",
    risks:
      "Potential hazards for assessment: " +
      info[2] +
      ".\n\nSite-specific risk ratings, controls and residual risk to be confirmed by the reviewer.",
    method:
      "Proposed phases: " +
      info[3] +
      ".\n\nDetailed sequence, dependencies and supervision arrangements pending review.",
    ppe: "Task-specific PPE and equipment requirements pending site assessment.",
    emergency:
      "Confirm site contacts, emergency arrangements and assembly point with " + site.lead + ".",
  };
}
export const overdue = (n: Notice) => n.status !== "Closed" && n.due < day();
export const complete = (checks: Check[]) =>
  checks.filter((c) => !c.draft && c.kind === "inspections");
export function average(checks: Check[]) {
  const values = complete(checks)
    .map((c) => result(c.answers))
    .filter((n): n is number => n !== null);
  return values.length
    ? Math.round((values.reduce((s, n) => s + n, 0) / values.length) * 10) / 10
    : null;
}
export function nextId(prefix: string, items: { id: string }[]) {
  return (
    prefix +
    "-" +
    String(
      Math.max(
        1000,
        ...items.map((it) =>
          it.id.startsWith(prefix + "-") ? Number(it.id.split("-")[1]) || 0 : 0,
        ),
      ) + 1,
    )
  );
}
export const within = (date: string, days: number, offset = 0) =>
  date <= day(-offset) && date >= day(1 - days - offset);
const seeds: [string, string, string, string, string, number, number][] = [
  ["Riverside Heights", "London", "Maya Ellis", "47 Mill Road", "SE1 2AX", 51.506, -0.089],
  ["Westgate Tower", "Manchester", "Ben Shaw", "8 Westgate Street", "M3 4AP", 53.48, -2.245],
  ["Harbour Point", "Bristol", "Alex Grant", "15 Quay Street", "BS1 4RN", 51.45, -2.6],
  ["Kingsway Plaza", "Birmingham", "Sarah Cole", "2 Kingsway", "B1 1BE", 52.48, -1.9],
  ["Oakfield Park", "Leeds", "Oliver Lane", "25 Oak Lane", "LS1 3AD", 53.8, -1.54],
  ["Parkside Quarter", "Oxford", "Grace King", "18 Regent Way", "OX1 2BB", 51.75, -1.25],
  ["Northbank Works", "Liverpool", "Jake Green", "7 North Lane", "L3 1AZ", 53.4, -2.99],
  ["Mill Lane School", "Reading", "Nina Patel", "45 Mill Lane", "RG1 3BT", 51.45, -0.97],
  ["Victoria Exchange", "Cardiff", "Amelia Bell", "90 Victoria Walk", "CF10 1AA", 51.48, -3.18],
  ["Atlas House", "Brighton", "Perry Day", "31 Shore Road", "BN1 2EB", 50.82, -0.14],
  ["Cedar Square", "Cambridge", "Tom Hunt", "7 Station Road", "CB1 2JD", 52.2, 0.12],
  ["Southwood Hall", "Southampton", "Lucy Wood", "94 Palmer Street", "SO14 1AG", 50.9, -1.4],
  ["Crown Court", "Bristol", "Alex Grant", "4 King Road", "BS2 3PL", 51.48, -2.61],
  ["Garden Studios", "London", "Maya Ellis", "25 Brook Lane", "W1A 1AA", 51.52, -0.1],
];
const findings = [
  "Missing edge protection",
  "Obstructed fire exit",
  "Incomplete scaffold tags",
  "First aid kit restock",
  "Site signage update",
  "Damaged walkway barrier",
  "PPE register incomplete",
  "Waste collection overdue",
  "Temporary lighting fault",
  "Visitor log incomplete",
  "Welfare cabin leak",
  "Dust control review",
  "Unsecured storage area",
  "Gate signage missing",
  "Delivery route review",
  "Fire register update",
  "Access ramp defect",
  "Expired training record",
  "Unmarked exclusion zone",
  "Induction log update",
  "Hoarding repair",
  "Equipment check pending",
  "Missing noticeboard",
  "Access gate repair",
];
const trades = ["General works", "Electrical", "Groundworks", "Joinery"];
const observationNotes = [
  "Delivery gate left open during the afternoon handover.",
  "Soap dispenser empty in the west welfare cabin.",
  "Restock request for the first aid box is still open.",
  "Materials stored in front of the fire exit on level 2.",
  "Offcuts left in the walkway beside the loading bay.",
  "The cleaning product register is missing the latest delivery.",
  "A loose floor covering was reported at the entrance.",
];
export function seed(): DB {
  const now = new Date();
  const today = dateKey(now);
  const latestTime = now.getHours() * 60 + now.getMinutes();
  function activityTime(check: Check, i: number, items: Check[]) {
    const index = i - items.findIndex((item) => item.date === check.date);
    const minutes = Math.max(
      0,
      (check.date === today ? latestTime - 15 : 16 * 60 + 15) - 75 * index,
    );
    return [Math.floor(minutes / 60), minutes % 60]
      .map((n) => String(n).padStart(2, "0"))
      .join(":");
  }
  const profile = {
    name: "Tony Turner",
    role: "Administrator",
    company: "Site Safety Consultants",
    email: "tony@example.com",
  };
  const sites: Site[] = seeds.map(([name, city, lead, address, postcode, lat, lng], i) => ({
    id: "S" + (100 + i),
    ref: "PRJ-" + (2401 + i),
    name,
    city,
    lead,
    team: "Sam Hill, Morgan Lane",
    address,
    postcode,
    lat,
    lng,
    progress: i > 11 ? 100 : 30 + ((i * 17 + 45) % 65),
    archived: i > 11,
    photo: "",
    art: i % 5,
    start: day(i === 11 ? -9 : i === 10 ? -22 : -205 - i * 12),
    end: day(i > 11 ? -60 : 130 + i * 7),
  }));
  const checks: Check[] = [];
  function make(i: number, k: Kind, age: number, target: number, draft = false) {
    const site = sites[i],
      list = questions(k),
      loss = Math.round(((100 - target) * list.length) / 50);
    const answers: Answer[] = list.map((_, j) => {
      const rank = (j + i * 5 + age) % list.length;
      if (draft && j > 3) return {};
      if (k === "observations" && rank < loss) {
        return {
          mark: rank === 0 && age % 5 === 0 ? 0 : 5,
          note: observationNotes[j],
        };
      }
      if (rank < Math.floor(loss / 4))
        return { mark: 0, note: "Follow-up required by site management." };
      if (rank < loss - Math.floor(loss / 4))
        return { mark: 5, note: "Review during the next visit." };
      return { mark: 10 };
    });
    const observer =
      k === "observations" ? [profile.name, "Morgan Lane", "Sam Hill"][i % 3] : profile.name;
    checks.push({
      id: nextId(modules[k].prefix, checks),
      kind: k,
      site: site.id,
      date: day(-age),
      lead: site.lead,
      present: site.lead,
      by: observer,
      notes: "Site walk completed with " + site.lead + ".",
      advice: "Review open items at the next coordination meeting.",
      answers,
      sign: draft ? "" : observer,
      manager: draft ? "" : site.lead,
      photo: "",
      draft,
    });
  }
  for (let a = 140; a >= 0; a--) {
    const n = a < 30 ? [2, 3, 1, 3, 2, 1, 2, 3, 2, 1][a % 10] : a < 60 ? (a % 3 ? 2 : 1) : 1;
    const trend = [
      97, 96, 94, 96, 92, 90, 93, 94, 91, 89, 92, 95, 93, 90, 89, 92, 93, 90, 87, 89, 92, 90, 87,
      86, 89, 91, 88, 85, 86, 83,
    ];
    for (let j = 0; j < n; j++) {
      const i = (a * 3 + j * 7) % (a > 22 ? 10 : a > 9 ? 11 : 12);
      make(i, "inspections", a, Math.min(100, (trend[a] || 84 + ((a * 3) % 8)) + (j ? 2 : -2)));
    }
    if (a % 3 === 0) make(a % 10, "observations", a, a % 15 === 0 ? 86 : a % 4 ? 93 : 100);
  }
  for (let i = 0; i < 12; i++)
    make(i, "setup", Math.min(125, Math.abs(i - 11) * 10 + 4), i % 3 ? 100 : 90);
  make(1, "inspections", 1, 90, true);
  make(3, "observations", 2, 95, true);
  make(5, "setup", 3, 94, true);
  checks.sort((a, b) => b.date.localeCompare(a.date));
  const notices: Notice[] = findings.map((title, i) => {
    const s = sites[(i * 5) % 12],
      c =
        checks.find(
          (c) =>
            c.site === s.id &&
            !c.draft &&
            c.kind === "inspections" &&
            c.date <= day(-Math.min(4 + i, 18)),
        ) || checks.find((c) => c.site === s.id && !c.draft);
    const done = i >= 14;
    return {
      id: "NC-" + (1030 + i),
      site: s.id,
      date: c?.date || day(-7),
      title,
      type: i % 5 === 0 ? "Prohibition" : "Improvement",
      assigned: s.lead,
      trade: trades[i % 4],
      contractor: i % 2 ? "Bridge Construction" : "Internal",
      issue: title + " recorded during the walk-through at " + s.name + ".",
      action: "Arrange corrective work and provide photographic confirmation for review.",
      due: day(i - 4),
      photo: "",
      evidence: "",
      resolution: i >= 11 ? "Follow-up completed and recorded by " + s.lead + "." : "",
      status: done ? "Closed" : i >= 11 ? "In review" : i % 2 ? "In progress" : "Open",
      linked: c?.id || "",
      closed: done ? day(-1) : "",
      sign: done ? profile.name : "",
      by: profile.name,
    };
  });
  const rams: Rams[] = sites.slice(0, 12).map((s, i) => ({
    id: "RAM-" + (1020 + i),
    site: s.id,
    title: templates[i % 5][0],
    by: profile.name,
    date: day(-i - 1),
    contractor: "Bridge Construction",
    status: i % 3 === 0 ? "In review" : i % 3 === 1 ? "Draft" : "Approved",
    ...draftText(i % 5, s, templates[i % 5][0]),
    sign: i % 3 === 2 ? profile.name : "",
    version: 1,
    history: ["Version 1 created by " + profile.name],
  }));
  const visits = sites.slice(0, 7).map((s, i) => ({
    id: "VIS-" + (1001 + i),
    date: day(i * 2 + 1),
    site: s.id,
    by: profile.name,
    cancelled: false,
  }));
  return {
    profile,
    sites,
    checks,
    notices,
    rams,
    visits,
    summaries: [
      {
        category: "Environmental",
        site: sites[0].id,
        date: day(-3),
        count: 1,
        green: 10,
        amber: 0,
        red: 0,
      },
    ],
    activities: checks
      .filter((c) => !c.draft)
      .slice(0, 100)
      .map((c, i, items) => ({
        text: modules[c.kind].name + " completed · " + c.id,
        site: c.site,
        path: "/" + c.kind + "/" + c.id,
        date: c.date,
        actor: c.by,
        time: activityTime(c, i, items),
      })),
  };
}
type Store = DB & {
  scope: string;
  period: number;
  dark: boolean;
  read: string[];
  saved: boolean;
  patch: (
    values: Partial<DB & { scope: string; period: number; dark: boolean; read: string[] }>,
    event?: Omit<Activity, "date">,
  ) => void;
  reset: () => void;
};
// Read existing browser demos until their first successful save under the new name.
const legacyWorkspaceKey = "sheqq.workspace.v1";
export const useStore = create<Store>()(
  persist(
    (set) => ({
      ...seed(),
      scope: "",
      period: 30,
      dark: false,
      read: [],
      saved: true,
      patch: (values, event) =>
        set((s) => ({
          ...values,
          ...(event
            ? {
                activities: [
                  {
                    ...event,
                    date: day(),
                    actor: s.profile.name,
                    time: new Date().toLocaleTimeString("en-GB", {
                      hour: "2-digit",
                      minute: "2-digit",
                    }),
                  },
                  ...s.activities,
                ].slice(0, 100),
              }
            : {}),
        })),
      reset: () => set({ ...seed(), scope: "", period: 30, read: [], saved: true }),
    }),
    {
      name: "sheq.workspace.v1",
      skipHydration: true,
      storage: {
        getItem(name) {
          try {
            return JSON.parse(
              localStorage.getItem(name) ?? localStorage.getItem(legacyWorkspaceKey) ?? "null",
            );
          } catch {
            return null;
          }
        },
        setItem(name, value) {
          let saved = true;
          try {
            localStorage.setItem(name, JSON.stringify(value));
            localStorage.removeItem(legacyWorkspaceKey);
          } catch {
            saved = false;
          }
          if (saved !== value.state.saved)
            queueMicrotask(() => {
              if (useStore.getState().saved !== saved) useStore.setState({ saved });
            });
        },
        removeItem(name) {
          localStorage.removeItem(name);
          localStorage.removeItem(legacyWorkspaceKey);
        },
      },
    },
  ),
);
export function inScope(db: Store, id: string) {
  return db.scope ? db.scope === id : db.sites.some((s) => s.id === id && !s.archived);
}
export const update = <T extends { id: string }>(arr: T[], entry: T) =>
  arr.some((a) => a.id === entry.id)
    ? arr.map((a) => (a.id === entry.id ? entry : a))
    : [entry, ...arr];
export const getSite = (id: string) => useStore.getState().sites.find((s) => s.id === id)!;
