"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { ReportCalendar } from "./report-period";
import {
  daysRange,
  dayOptions,
  monthOptions,
  initialRange,
  rollingRange,
  rangeQuery,
  rangeLabel,
} from "@/lib/report-dates";
import {
  ArrowRight,
  CalendarClock,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  FileText,
  Plus,
  Sparkles,
  TriangleAlert,
  ShieldCheck,
  Files,
  Eye,
  CheckCircle2,
  ChartNoAxesCombined,
} from "lucide-react";
import { type Kind, modules, result } from "@/lib/checklists";
import { type Check, type Notice, type Rams, type Site, fmt, pct, overdue } from "@/lib/store";
import { type SiteRecords, siteReport } from "@/lib/sites";
import { registerEntry } from "@/lib/inspections";
import { Card, CSV, PDF, Grid, Empty, SearchBox, Badge, go } from "./ui";
import { checkColumns, observationColumns } from "./inspections";
import Schedule from "./schedule";
import { NoticeStatus, NoticeTitle } from "./notice-ui";

const names = {
  inspections: "Inspections",
  observations: "Observations",
  setup: "Site setup checks",
};
const create = {
  inspections: "New inspection",
  observations: "New observation",
  setup: "New setup check",
};

function RegisterFilter({
  value,
  set,
  options,
  label,
}: {
  value: string;
  set: (value: string) => void;
  options: string[];
  label: string;
}) {
  return (
    <label className="innerselect">
      <select aria-label={label} value={value} onChange={(e) => set(e.target.value)}>
        <option value="">All statuses</option>
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
      <ChevronDown />
    </label>
  );
}

function NoMatches({ reset }: { reset: () => void }) {
  return (
    <Empty text="No matching records">
      <button className="link" onClick={reset}>
        Clear filters
      </button>
    </Empty>
  );
}

function SetupBreakdown({ site, record }: { site: Site; record: Check }) {
  let index = 0;
  return (
    <Card
      className="setup-breakdown"
      title="Latest setup check"
      extra={
        <button className="link" onClick={() => go("/sites/" + site.id + "/setup/" + record.id)}>
          {record.id} · {fmt(record.date)} <ArrowRight />
        </button>
      }
    >
      <div className="setup-sections">
        {modules.setup.sections.map(([title, items]) => {
          const group = record.answers.slice(index, index + items.length);
          index += items.length;
          const score = result(group);
          return (
            <div key={title}>
              <small>{title}</small>
              <strong>{pct(score)}</strong>
              <div className="setup-bars">
                {group.map(({ mark }, i) => (
                  <span
                    key={items[i]}
                    title={
                      items[i] +
                      " · " +
                      (mark === 10
                        ? "Yes"
                        : mark === 0
                          ? "No · Red"
                          : mark === 5
                            ? "No · Amber"
                            : "N/A")
                    }
                    className={
                      mark === 10 ? "green" : mark === 0 ? "red" : mark === 5 ? "amber" : "na"
                    }
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

export function CheckRegister({
  site,
  kind,
  records,
  recent = false,
  schedule = false,
}: {
  site: Site;
  kind: Kind;
  records: Check[];
  recent?: boolean;
  schedule?: boolean;
}) {
  const [query, search] = useState("");
  const [status, filter] = useState("");
  const base = "/sites/" + site.id + "/" + kind;
  const rows = (recent ? records.slice(0, 4) : records)
    .filter(
      (c) =>
        (!status || (c.draft ? "Draft" : "Completed") === status) &&
        [c.id, fmt(c.date), c.lead, c.by]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase().trim()),
    )
    .map((record) => registerEntry(record, site));
  const latest = kind === "setup" && records.find((c) => !c.draft);
  const title = recent ? "Recent inspections" : names[kind];
  if (schedule)
    return (
      <>
        <button className="link" onClick={() => go(base)}>
          Back to inspections
        </button>
        <Schedule siteId={site.id} />
      </>
    );
  return (
    <>
      {latest && <SetupBreakdown site={site} record={latest} />}
      <Card
        className="project-register check-log"
        title={
          <>
            {title}
            {!recent && <span className="site-total">{records.length}</span>}
          </>
        }
        extra={
          recent ? (
            <button className="link" onClick={() => go(base)}>
              View all <ArrowRight />
            </button>
          ) : (
            !site.archived && (
              <div className="actions">
                {kind === "inspections" && (
                  <button className="btn" onClick={() => go(base + "/schedule")}>
                    <CalendarClock />
                    Scheduled visits
                  </button>
                )}
                <button className="btn primary" onClick={() => go(base + "/new")}>
                  <Plus />
                  {create[kind]}
                </button>
              </div>
            )
          )
        }
      >
        {!recent && !!records.length && (
          <div className="record-tools">
            <SearchBox
              placeholder="Search reference, date or person…"
              value={query}
              onChange={search}
            />
            <RegisterFilter
              label="Record status"
              value={status}
              set={filter}
              options={["Completed", "Draft"]}
            />
          </div>
        )}
        {!records.length ? (
          <Empty text={"No " + names[kind].toLowerCase() + " yet"} />
        ) : !rows.length ? (
          <NoMatches
            reset={() => {
              search("");
              filter("");
            }}
          />
        ) : (
          <Grid
            key={JSON.stringify([query, status])}
            compactSort
            rows={rows}
            size={8}
            cols={kind === "observations" ? observationColumns : checkColumns}
            open={({ record }) => {
              const edit = kind === "setup" && record.draft && !site.archived;
              go(base + "/" + record.id + (edit ? "/edit" : ""));
            }}
          />
        )}
      </Card>
    </>
  );
}

export function NoticeRegister({ site, notices }: { site: Site; notices: Notice[] }) {
  const [query, search] = useState("");
  const [status, filter] = useState("");
  const base = "/sites/" + site.id + "/notices";
  const rows = notices.filter(
    (n) =>
      (!status || (status === "Overdue" ? overdue(n) : n.status === status)) &&
      [n.id, n.title, n.assigned, n.contractor, n.type]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <Card
      className="project-register notice-log"
      title={
        <>
          Non-compliance notices <span className="site-total">{notices.length}</span>
        </>
      }
      extra={
        !site.archived && (
          <button className="btn primary" onClick={() => go(base + "/new")}>
            <Plus />
            Raise notice
          </button>
        )
      }
    >
      {notices.length ? (
        <>
          <div className="record-tools">
            <SearchBox placeholder="Search notices or assignees…" value={query} onChange={search} />
            <RegisterFilter
              label="Notice status"
              value={status}
              set={filter}
              options={["Open", "In progress", "In review", "Overdue", "Closed"]}
            />
          </div>
          {rows.length ? (
            <Grid
              key={JSON.stringify([query, status])}
              compactSort
              rows={rows}
              open={(n) => go(base + "/" + n.id)}
              cols={[
                {
                  name: "Notice",
                  value: (n) => n.title,
                  render: (n) => <NoticeTitle n={n} />,
                },
                { name: "Assigned to", value: (n) => n.assigned },
                {
                  name: "Issued",
                  value: (n) => n.date,
                  render: (n) => fmt(n.date),
                },
                {
                  name: "Due date",
                  value: (n) => n.due,
                  render: (n) => (
                    <span className={overdue(n) ? "late" : ""}>
                      {fmt(n.due)}
                      {overdue(n) && <small className="late">Overdue</small>}
                    </span>
                  ),
                },
                {
                  name: "Status",
                  value: (n) => n.status,
                  render: (n) => <NoticeStatus status={n.status} />,
                },
              ]}
            />
          ) : (
            <NoMatches
              reset={() => {
                search("");
                filter("");
              }}
            />
          )}
        </>
      ) : (
        <Empty text="No notices issued" />
      )}
    </Card>
  );
}

export function RamsLibrary({ site, documents }: { site: Site; documents: Rams[] }) {
  const [query, search] = useState("");
  const [status, filter] = useState("");
  const base = "/sites/" + site.id + "/rams";
  const rows = documents.filter(
    (r) =>
      (!status || r.status === status) &&
      [r.id, r.title, r.by, r.contractor]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <Card
      className="project-register"
      title={
        <>
          RAMS documents <span className="site-total">{documents.length}</span>
        </>
      }
      extra={
        !site.archived && (
          <div className="actions">
            <button className="btn" onClick={() => go(base + "/new")}>
              <Plus />
              New RAMS
            </button>
            <button className="btn primary" onClick={() => go(base + "/new/ai")}>
              <Sparkles />
              Generate with AI
            </button>
          </div>
        )
      }
    >
      {documents.length ? (
        <>
          <div className="record-tools">
            <SearchBox
              placeholder="Search documents or contractors…"
              value={query}
              onChange={search}
            />
            <RegisterFilter
              label="Document status"
              value={status}
              set={filter}
              options={["Draft", "In review", "Approved"]}
            />
          </div>
          {rows.map((d) => (
            <button key={d.id} className="document-entry" onClick={() => go(base + "/" + d.id)}>
              <span className="tile blue">
                <FileText />
              </span>
              <span>
                <b>{d.title}</b>
                <small>
                  {d.id} · Version {d.version}
                </small>
              </span>
              <span>
                <small>Contractor</small>
                {d.contractor || "—"}
              </span>
              <span>
                <small>Updated by {d.by}</small>
                {fmt(d.date)}
              </span>
              <Badge>{d.status}</Badge>
              <ChevronRight />
            </button>
          ))}
          {!rows.length && (
            <NoMatches
              reset={() => {
                search("");
                filter("");
              }}
            />
          )}
        </>
      ) : (
        <Empty text="No RAMS documents yet" />
      )}
    </Card>
  );
}

export function SiteReports({ site, data }: { site: Site; data: SiteRecords }) {
  const params = useSearchParams();
  const all = daysRange(0, [...data.checks, ...data.notices, ...data.rams]);
  const [range, setRange] = useState(() => initialRange(params, all));
  const [open, toggle] = useState(false);
  const periods = [
    { label: "All time", range: all },
    ...monthOptions.map((m) => ({
      label: m === 1 ? "Last 1 month" : "Last " + m + " months",
      range: rollingRange(m),
    })),
    ...dayOptions.map((d) => ({ label: "Last " + d + " days", range: daysRange(d, []) })),
  ];
  const selected = periods.find((p) => p.range.from === range.from && p.range.to === range.to);
  const report = siteReport(data, range);
  const period = rangeLabel(range);
  const headline = [
    ["Average inspection score", pct(report.score), ShieldCheck, "green"],
    ["Inspections", report.inspections, ClipboardList, "blue"],
    ["Observations", report.observations, Eye, "purple"],
    ["Site setup checks", report.setup, CheckCircle2, "pink"],
  ] as const;
  const breakdown = [
    [
      "Findings",
      [
        ["Red findings", report.red],
        ["Amber findings", report.amber],
      ],
    ],
    [
      "Notices",
      [
        ["Issued", report.issued],
        ["Still open", report.open],
        ["Overdue", report.overdue],
      ],
    ],
    [
      "RAMS",
      [
        ["Documents updated", report.documents],
        ["Approved", report.approved],
      ],
    ],
  ] as const;
  const rows = [
    ["Site", site.name],
    ["Project number", site.ref],
    ["Reporting period", period],
    ...headline.map(([label, value]) => [label, String(value)]),
    ...breakdown.flatMap(([group, metrics]) =>
      metrics.map(([label, value]) => [group + " · " + label, String(value)]),
    ),
  ];
  return (
    <Card
      className="project-register report-sheet"
      title="Site summary"
      extra={
        <div className="actions">
          <label className="innerselect">
            <select
              value={selected?.label || "custom"}
              aria-label="Reporting period"
              onChange={(e) => {
                const choice = periods.find((p) => p.label === e.target.value);
                if (choice) setRange(choice.range);
                else toggle(true);
              }}
            >
              {periods.map((p) => (
                <option key={p.label}>{p.label}</option>
              ))}
              <option value="custom">Custom date range</option>
            </select>
            <ChevronDown />
          </label>
          <CSV
            name={"SHEQ " + site.ref + " summary " + range.from + " to " + range.to}
            rows={[["Measure", "Result"], ...rows]}
          />
          <PDF
            title={site.name + " - Site summary " + period}
            headers={["Measure", "Result"]}
            rows={rows}
          />
        </div>
      }
    >
      <button className="link rp-site-date" onClick={() => toggle(true)}>
        <CalendarClock />
        {period}
        <ChevronDown />
      </button>
      {open && <ReportCalendar range={range} onChange={setRange} onClose={() => toggle(false)} />}
      <div className="report-headline">
        {headline.map(([label, value, Icon, tone]) => (
          <div key={label}>
            <span className={"tile " + tone}>
              <Icon />
            </span>
            <span>
              <small>{label}</small>
              <strong>{value}</strong>
            </span>
          </div>
        ))}
      </div>
      <div className="report-breakdown">
        {breakdown.map(([title, metrics], i) => {
          const Icon = [ChartNoAxesCombined, TriangleAlert, Files][i];
          return (
            <div key={title}>
              <h3>
                <Icon />
                {title}
              </h3>
              {metrics.map(([label, value]) => (
                <div key={label} className="between">
                  <span>{label}</span>
                  <b>{value}</b>
                </div>
              ))}
            </div>
          );
        })}
      </div>
      <div className="between report-foot">
        <small>
          Checks exclude drafts. Notices use the issue date and RAMS use the latest update.
        </small>
        <button className="link" onClick={() => go("/reports/" + site.id + rangeQuery(range))}>
          Open full reports <ArrowRight />
        </button>
      </div>
    </Card>
  );
}
