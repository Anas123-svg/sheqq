"use client";
import { useState } from "react";
import {
  CalendarDays,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  FilePenLine,
  Plus,
  SlidersHorizontal,
} from "lucide-react";
import { emptyFilters, type InspectionRow, registerRows } from "@/lib/inspections";
import { fmt, pct, inScope, useStore } from "@/lib/store";
import { type Column, Card, CSV, Empty, Field, Grid, PageHead, SearchBox, SiteArt, go } from "./ui";
import Schedule from "./schedule";

function Score({ row }: { row: InspectionRow }) {
  const { record, answered, score } = row;
  if (record.draft)
    return (
      <span className="draftcount">
        {answered}/{record.answers.length} checks
      </span>
    );
  if (score == null) return <span className="dim">N/A</span>;
  return (
    <span className={"inspectionscore " + (score >= 90 ? "green" : score >= 75 ? "amber" : "red")}>
      <span className="track">
        <span style={{ width: pct(score) }} />
      </span>
      <span>{pct(score)}</span>
    </span>
  );
}

function Findings({ red, amber }: InspectionRow) {
  return (
    <span className="findingpair">
      <span className="red" title={red + " red findings"}>
        <i />
        {red}
        <span className="sr-only"> red</span>
      </span>
      <span className="amber" title={amber + " amber findings"}>
        <i />
        {amber}
        <span className="sr-only"> amber</span>
      </span>
    </span>
  );
}

const columns: Column<InspectionRow>[] = [
  {
    name: "Site",
    value: ({ site }) => site.name,
    render: ({ site, record }) => (
      <div className="siteName">
        <SiteArt site={site} />
        <div>
          <strong>{site.name}</strong>
          <small>
            <span className="inlineRef">{record.id} · </span>
            {site.city}
          </small>
        </div>
      </div>
    ),
  },
  { name: "Reference", value: ({ record }) => record.id },
  {
    name: "Visit date",
    value: ({ record }) => record.date,
    render: ({ record }) => <time dateTime={record.date}>{fmt(record.date)}</time>,
  },
  {
    name: "Inspector",
    value: ({ record }) => record.by,
    render: ({ record }) => (
      <span className="inspector">
        <span aria-hidden="true">
          {record.by
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((w) => w[0])
            .join("")
            .toUpperCase()}
        </span>
        {record.by}
      </span>
    ),
  },
  {
    name: "Score",
    value: (r) => (r.record.draft ? -2 : (r.score ?? -1)),
    render: (r) => <Score row={r} />,
  },
  { name: "Findings", value: (r) => r.amber + r.red, render: (r) => <Findings {...r} /> },
  {
    name: "Status",
    value: ({ record }) => (record.draft ? "Draft" : "Completed"),
    render: ({ record }) =>
      record.draft ? (
        <span className="insstatus purple">
          <FilePenLine />
          Draft
        </span>
      ) : (
        <span className="insstatus green">
          <CheckCircle2 />
          Completed
        </span>
      ),
  },
];

type View = "All inspections" | "Completed" | "Drafts" | "Scheduled";
const views = [
  ["All inspections", ClipboardList, "pink"],
  ["Completed", CheckCircle2, "green"],
  ["Drafts", FilePenLine, "purple"],
  ["Scheduled", CalendarClock, "blue"],
] as const;

export default function InspectionRegister({ id }: { id?: string }) {
  const db = useStore();
  const view: View =
    id === "schedule"
      ? "Scheduled"
      : id === "drafts"
        ? "Drafts"
        : id === "period" || id === "completed"
          ? "Completed"
          : "All inspections";
  const [filters, setFilters] = useState({ ...emptyFilters, days: id === "period" ? db.period : 0 });
  const [expanded, expand] = useState(false);
  const sites = db.sites.filter((s) => inScope(db, s.id));
  const inspections = db.checks.filter((r) => r.kind === "inspections" && inScope(db, r.site));
  const draftCount = inspections.filter((c) => c.draft).length;
  const counts = {
    "All inspections": inspections.length,
    Completed: inspections.length - draftCount,
    Drafts: draftCount,
    Scheduled: db.visits.filter((v) => !v.cancelled && inScope(db, v.site)).length,
  };
  const inspectors = Array.from(new Set(inspections.map((c) => c.by))).sort();
  const rows =
    view === "Scheduled"
      ? []
      : registerRows(inspections, sites, filters).filter(
          ({ record }) => view === "All inspections" || record.draft === (view === "Drafts"),
        );
  const extraCount = [filters.site, filters.inspector, filters.finding].filter(Boolean).length;
  const filtered = Boolean(filters.search || filters.days || extraCount);
  const scheduled = view === "Scheduled";
  function changeView(next: View) {
    if (next === view) return;
    const suffix = {
      "All inspections": "",
      Scheduled: "/schedule",
      Completed: "/completed",
      Drafts: "/drafts",
    }[next];
    go("/inspections" + suffix);
  }
  return (
    <>
      <PageHead title="Health & Safety inspections">
        {!scheduled && (
          <CSV
            name="inspections"
            label="Export CSV"
            rows={[
              [
                "Reference",
                "Site",
                "Date",
                "Inspector",
                "Score",
                "Status",
                "Answered",
                "Red findings",
                "Amber findings",
              ],
              ...rows.map(({ record, site, score, red, amber, answered }) => [
                record.id,
                site.name,
                record.date,
                record.by,
                record.draft ? "" : pct(score),
                record.draft ? "Draft" : "Completed",
                answered,
                red,
                amber,
              ]),
            ]}
          />
        )}
        <button className="btn primary" onClick={() => go("/inspections/new")}>
          <Plus />
          New inspection
        </button>
      </PageHead>
      <div className="inspectionviews" role="group" aria-label="Inspection views">
        {views.map(([label, Icon, tone]) => (
          <button
            className={"card inspectionview " + tone}
            key={label}
            aria-pressed={view === label}
            onClick={() => changeView(label)}
          >
            <span className="tile">
              <Icon />
            </span>
            <span>
              {label}
              <strong>{counts[label].toLocaleString("en-GB")}</strong>
            </span>
            {view === label && <Check className="viewcheck" aria-hidden="true" />}
          </button>
        ))}
      </div>
      {scheduled ? (
        <Schedule />
      ) : (
        <Card className="inspectionregister">
          <div className="registertools">
            <h2>
              {view === "Drafts"
                ? "Draft inspections"
                : view === "Completed"
                  ? "Completed inspections"
                  : "Inspection register"}
              <span className="sitecount" aria-live="polite">
                {rows.length}
              </span>
            </h2>
            <SearchBox
              value={filters.search}
              onChange={(search) => setFilters({ ...filters, search })}
              placeholder="Search site, ID or inspector…"
            />
            <label className="period">
              <CalendarDays />
              <select
                aria-label="Inspection date range"
                value={filters.days}
                onChange={(e) => setFilters({ ...filters, days: +e.target.value })}
              >
                <option value="0">All dates</option>
                {[7, 30, 90, 365].map((d) => (
                  <option key={d} value={d}>
                    Last {d} days
                  </option>
                ))}
              </select>
              <ChevronDown />
            </label>
            <button
              className="btn filtertoggle"
              aria-expanded={expanded}
              onClick={() => expand(!expanded)}
            >
              <SlidersHorizontal />
              Filters{extraCount > 0 && <span>{extraCount}</span>}
            </button>
          </div>
          {expanded && (
            <div className="registerfilters">
              {!db.scope && (
                <Field label="Site">
                  <select
                    value={filters.site}
                    onChange={(e) => setFilters({ ...filters, site: e.target.value })}
                  >
                    <option value="">All sites</option>
                    {sites.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
              <Field label="Inspector">
                <select
                  value={filters.inspector}
                  onChange={(e) => setFilters({ ...filters, inspector: e.target.value })}
                >
                  <option value="">All inspectors</option>
                  {inspectors.map((person) => (
                    <option key={person}>{person}</option>
                  ))}
                </select>
              </Field>
              <Field label="Findings">
                <select
                  value={filters.finding}
                  onChange={(e) => setFilters({ ...filters, finding: e.target.value })}
                >
                  <option value="">All findings</option>
                  <option value="red">Has red findings</option>
                  <option value="amber">Has amber findings</option>
                  {view !== "Drafts" && <option value="none">No findings</option>}
                </select>
              </Field>
              <button className="link" disabled={!filtered} onClick={() => setFilters(emptyFilters)}>
                Clear filters
              </button>
            </div>
          )}
          {rows.length ? (
            <Grid
              key={JSON.stringify([view, filters])}
              compactSort
              rows={rows}
              cols={columns}
              initialSort={[{ id: "Visit date", desc: true }]}
              open={({ record }) => go("/inspections/" + record.id + (record.draft ? "/edit" : ""))}
            />
          ) : (
            <Empty
              text={
                filtered
                  ? "No matching inspections"
                  : view === "Drafts"
                    ? "No drafts to resume"
                    : "No inspections yet"
              }
            >
              {filtered && !expanded && (
                <button className="link" onClick={() => setFilters(emptyFilters)}>
                  Clear filters
                </button>
              )}
            </Empty>
          )}
        </Card>
      )}
    </>
  );
}
