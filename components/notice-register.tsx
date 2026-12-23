"use client";
import { useState } from "react";
import {
  CalendarCheck,
  Check,
  ChevronDown,
  CircleCheck,
  ClipboardCheck,
  ClipboardList,
  Clock3,
  ListFilter,
  Plus,
  SlidersHorizontal,
  TriangleAlert,
} from "lucide-react";
import { type Notice, type Site, fmt } from "@/lib/store";
import {
  defaultNoticeFilters,
  noticeCsv,
  noticeRows,
  noticeViews,
  inView,
  stages,
} from "@/lib/notices";
import {
  type Column,
  Card,
  CSV,
  Empty,
  Field,
  Grid,
  PageHead,
  SearchBox,
  SiteName,
  go,
} from "./ui";
import { NoticeTitle, NoticeStatus, Deadline } from "./notice-ui";

const visuals = {
  "": [ClipboardList, "pink"],
  open: [Clock3, "blue"],
  "on-track": [CalendarCheck, "green"],
  overdue: [TriangleAlert, "red"],
  review: [ClipboardCheck, "purple"],
  closed: [CircleCheck, "green"],
} as const;
type Row = ReturnType<typeof noticeRows>[number];
const columns: Column<Row>[] = [
  { name: "Notice", value: ({ n }) => n.title, render: ({ n }) => <NoticeTitle n={n} /> },
  {
    name: "Site",
    value: ({ site }) => site.name,
    render: ({ site }) => <SiteName site={site} art />,
  },
  {
    name: "Assigned to",
    value: ({ n }) => n.assigned,
    render: ({ n }) => (
      <span className="inspector">
        <span aria-hidden>
          {n.assigned
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((w) => w[0])
            .join("")
            .toUpperCase()}
        </span>
        {n.assigned}
      </span>
    ),
  },
  {
    name: "Issued",
    value: ({ n }) => n.date,
    render: ({ n }) => <time dateTime={n.date}>{fmt(n.date)}</time>,
  },
  { name: "Due date", value: ({ n }) => n.due, render: ({ n }) => <Deadline n={n} /> },
  {
    name: "Status",
    value: ({ n }) => n.status,
    render: ({ n }) => <NoticeStatus status={n.status} />,
  },
];

export default function NoticeRegister({
  view,
  sites,
  notices,
}: {
  view: string;
  sites: Site[];
  notices: Notice[];
}) {
  const [filters, setFilters] = useState(defaultNoticeFilters);
  const [expanded, expand] = useState(false);
  const rows = noticeRows(notices, sites, view, filters);
  const visible = notices.filter((n) => inView(n, view));
  const assignees = Array.from(new Set(visible.map((n) => n.assigned))).sort();
  const more = [filters.site, filters.assigned, filters.status, filters.days].filter(
    Boolean,
  ).length;
  const filtered = !!(filters.search || filters.type || more);
  const suffix = view ? "?from=" + view : "";
  const set = (patch: Partial<typeof filters>) => setFilters((v) => ({ ...v, ...patch }));
  return (
    <>
      <PageHead title="Non-compliance">
        <CSV name="Notices" label="Export CSV" rows={noticeCsv(rows)} />
        <button className="btn primary" onClick={() => go("/notices/new" + suffix)}>
          <Plus />
          Raise notice
        </button>
      </PageHead>
      <div className="nc-views" role="group" aria-label="Notice views">
        {noticeViews.map(([key, label]) => {
          const [Icon, tone] = visuals[key];
          return (
            <button
              key={key}
              className={"card inspectionview " + tone}
              aria-pressed={view === key}
              onClick={() => go(key ? "/notices/" + key : "/notices")}
            >
              <span className="tile">
                <Icon />
              </span>
              <span>
                {label}
                <strong>{notices.filter((n) => inView(n, key)).length}</strong>
              </span>
              {view === key && <Check className="viewcheck" aria-hidden />}
            </button>
          );
        })}
      </div>
      <Card className="nc-register">
        <div className="registertools">
          <h2>
            {view ? noticeViews.find(([key]) => key === view)?.[1] : "Notice register"}
            <span className="sitecount" aria-live="polite">
              {rows.length}
            </span>
          </h2>
          <SearchBox
            value={filters.search}
            onChange={(search) => set({ search })}
            placeholder="Search notice, site or person…"
          />
          <label className="period">
            <ListFilter />
            <select
              aria-label="Notice type"
              value={filters.type}
              onChange={(e) => set({ type: e.target.value })}
            >
              <option value="">All types</option>
              <option>Improvement</option>
              <option>Prohibition</option>
            </select>
            <ChevronDown />
          </label>
          <button
            className="btn filtertoggle"
            aria-expanded={expanded}
            onClick={() => expand(!expanded)}
          >
            <SlidersHorizontal />
            Filters{more > 0 && <span>{more}</span>}
          </button>
        </div>
        {expanded && (
          <div className="registerfilters">
            {sites.length > 1 && (
              <Field label="Site">
                <select value={filters.site} onChange={(e) => set({ site: e.target.value })}>
                  <option value="">All sites</option>
                  {sites.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <Field label="Assigned to">
              <select value={filters.assigned} onChange={(e) => set({ assigned: e.target.value })}>
                <option value="">Everyone</option>
                {assignees.map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
            </Field>
            {!["review", "closed"].includes(view) && (
              <Field label="Status">
                <select value={filters.status} onChange={(e) => set({ status: e.target.value })}>
                  <option value="">All statuses</option>
                  {stages
                    .filter((s) => !view || s !== "Closed")
                    .map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                </select>
              </Field>
            )}
            <Field label="Issued">
              <select value={filters.days} onChange={(e) => set({ days: +e.target.value })}>
                <option value="0">All dates</option>
                {[7, 30, 90, 365].map((d) => (
                  <option key={d} value={d}>
                    Last {d} days
                  </option>
                ))}
              </select>
            </Field>
            <button
              className="link"
              disabled={!filtered}
              onClick={() => setFilters(defaultNoticeFilters)}
            >
              Clear filters
            </button>
          </div>
        )}
        {rows.length ? (
          <Grid
            key={JSON.stringify(filters)}
            compactSort
            rows={rows}
            cols={columns}
            initialSort={[{ id: "Due date", desc: view === "closed" }]}
            openLabel={({ n }) => "Open " + n.id + " · " + n.title}
            open={({ n }) => go("/notices/" + n.id + suffix)}
          />
        ) : (
          <Empty
            text={
              filtered ? "No matching notices" : view ? "No notices in this view" : "No notices yet"
            }
          >
            {filtered && !expanded && (
              <button className="link" onClick={() => setFilters(defaultNoticeFilters)}>
                Clear filters
              </button>
            )}
            {!filtered && view && (
              <button className="link" onClick={() => go("/notices")}>
                View all notices
              </button>
            )}
          </Empty>
        )}
      </Card>
    </>
  );
}
