"use client";
import { useState } from "react";
import {
  CalendarDays,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Eye,
  FilePenLine,
  Flag,
  Plus,
  SlidersHorizontal,
} from "lucide-react";
import {
  emptyFilters,
  type InspectionRow,
  markLabel,
  observationLabel,
  observationTopics,
  registerRows,
  scoreTone,
  visitLabels,
  type VisitKind,
} from "@/lib/inspections";
import { modules } from "@/lib/checklists";
import { fmt, pct, inScope, useStore } from "@/lib/store";
import { type Column, Card, CSV, Empty, Field, Grid, PageHead, SearchBox, SiteArt, go } from "./ui";
import Schedule from "./schedule";

function Score({ row }: { row: InspectionRow }) {
  const { record, answered, score } = row;
  if (record.kind === "observations") {
    return (
      <span className="cdm-score">
        <span className="cdm-strip">
          {record.answers.map(({ mark }, i) => (
            <i
              key={i}
              className={mark == null ? "" : markLabel(mark).toLowerCase()}
              title={observationTopics[i] + " · " + observationLabel(mark)}
            />
          ))}
        </span>
        {record.draft ? (
          <span className="draftcount">
            {answered}/{record.answers.length} checks
          </span>
        ) : (
          pct(score)
        )}
      </span>
    );
  }
  if (record.draft)
    return (
      <span className="draftcount">
        {answered}/{record.answers.length} checks
      </span>
    );
  if (score == null) return <span className="dim">N/A</span>;
  return (
    <span className={"inspectionscore " + scoreTone(score)}>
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

const siteColumn: Column<InspectionRow> = {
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
};
export const checkColumns: Column<InspectionRow>[] = [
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
  {
    name: "Findings",
    value: (r) => r.amber + r.red,
    render: (r) => <Findings {...r} />,
  },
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

export const observationColumns: Column<InspectionRow>[] = checkColumns.map((column) => {
  if (column.name === "Inspector") return { ...column, name: "Observer" };
  if (column.name !== "Findings") return column;
  return {
    ...column,
    render: ({ findings, record }) => {
      if (!findings.length)
        return <span className="dim">{record.draft ? "None yet" : "None"}</span>;
      const first = findings[0];
      return (
        <span
          className={"cdm-finding " + markLabel(first.mark).toLowerCase()}
          title={findings.map((f) => f.name + " · " + markLabel(f.mark)).join("\n")}
        >
          <Flag />
          <span className="sr-only">{markLabel(first.mark)} finding · </span>
          <span>{first.name}</span>
          {findings.length > 1 && <b>+{findings.length - 1}</b>}
        </span>
      );
    },
  };
});

export default function VisitRegister({ id, kind }: { id?: string; kind: VisitKind }) {
  const db = useStore();
  const observation = kind === "observations";
  const { name, person } = visitLabels(kind);
  const path = "/" + kind;
  const view = id === "period" ? "completed" : id || "";
  const [filters, setFilters] = useState({
    ...emptyFilters,
    days: id === "period" ? db.period : 0,
  });
  const [expanded, expand] = useState(false);
  const sites = db.sites.filter((s) => inScope(db, s.id));
  const records = db.checks.filter((r) => r.kind === kind && inScope(db, r.site));
  const drafts = records.filter((c) => c.draft);
  const completed = records.filter((c) => !c.draft);
  const flagged = records.filter((c) => c.answers.some((a) => a.mark === 0 || a.mark === 5));
  const views = [
    ["", "All " + kind, observation ? Eye : ClipboardList, "pink", records.length],
    ["completed", "Completed", CheckCircle2, "green", completed.length],
    ["drafts", "Drafts", FilePenLine, "purple", drafts.length],
    observation
      ? (["findings", "With findings", Flag, "amber", flagged.length] as const)
      : ([
          "schedule",
          "Scheduled",
          CalendarClock,
          "blue",
          db.visits.filter((v) => !v.cancelled && inScope(db, v.site)).length,
        ] as const),
  ] as const;
  const selected =
    view === "completed"
      ? completed
      : view === "drafts"
        ? drafts
        : view === "findings"
          ? flagged
          : records;
  const inspectors = Array.from(new Set(selected.map((c) => c.by))).sort();
  const scheduled = view === "schedule";
  const rows = scheduled ? [] : registerRows(selected, sites, filters, kind);
  const extraCount = [filters.site, filters.inspector, filters.finding, filters.topic].filter(
    Boolean,
  ).length;
  const filtered = Boolean(filters.search || filters.days || extraCount);
  return (
    <>
      <PageHead title={modules[kind].title}>
        {!scheduled && (
          <CSV
            name={kind}
            label="Export CSV"
            rows={[
              [
                "Reference",
                "Site",
                "Date",
                person,
                "Score",
                "Status",
                "Answered",
                "Red findings",
                "Amber findings",
                ...(observation ? observationTopics : []),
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
                ...(observation ? record.answers.map((a) => observationLabel(a.mark)) : []),
              ]),
            ]}
          />
        )}
        <button className="btn primary" onClick={() => go(path + "/new")}>
          <Plus />
          New {name.toLowerCase()}
        </button>
      </PageHead>
      <div className="inspectionviews" role="group" aria-label={name + " views"}>
        {views.map(([slug, label, Icon, tone, count]) => (
          <button
            className={"card inspectionview " + tone}
            key={label}
            aria-pressed={view === slug}
            onClick={() => go(path + (slug ? "/" + slug : ""))}
          >
            <span className="tile">
              <Icon />
            </span>
            <span>
              {label}
              <strong>{count.toLocaleString("en-GB")}</strong>
            </span>
            {view === slug && <Check className="viewcheck" aria-hidden="true" />}
          </button>
        ))}
      </div>
      {scheduled ? (
        <Schedule />
      ) : (
        <Card
          className={observation ? "inspectionregister observation-register" : "inspectionregister"}
        >
          <div className="registertools">
            <h2>
              {view === "drafts"
                ? "Draft " + kind
                : view === "completed"
                  ? "Completed " + kind
                  : view === "findings"
                    ? "With findings"
                    : name + " register"}
              <span className="sitecount" aria-live="polite">
                {rows.length}
              </span>
            </h2>
            <SearchBox
              value={filters.search}
              onChange={(search) => setFilters({ ...filters, search })}
              placeholder={
                observation ? "Search site, ID or finding…" : "Search site, ID or inspector…"
              }
            />
            <label className="period">
              <CalendarDays />
              <select
                aria-label={name + " date range"}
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
              <Field label={person}>
                <select
                  value={filters.inspector}
                  onChange={(e) => setFilters({ ...filters, inspector: e.target.value })}
                >
                  <option value="">All {person.toLowerCase()}s</option>
                  {inspectors.map((who) => (
                    <option key={who}>{who}</option>
                  ))}
                </select>
              </Field>
              <Field label="Findings">
                <select
                  value={filters.finding}
                  onChange={(e) =>
                    setFilters({
                      ...filters,
                      finding: e.target.value,
                      topic: e.target.value === "none" ? "" : filters.topic,
                    })
                  }
                >
                  <option value="">All findings</option>
                  <option value="red">Has red findings</option>
                  <option value="amber">Has amber findings</option>
                  {view !== "drafts" && view !== "findings" && (
                    <option value="none">No findings</option>
                  )}
                </select>
              </Field>
              {observation && (
                <Field label="Finding category">
                  <select
                    value={filters.topic}
                    disabled={filters.finding === "none"}
                    onChange={(e) => setFilters({ ...filters, topic: e.target.value })}
                  >
                    <option value="">All categories</option>
                    {observationTopics.map((topic) => (
                      <option key={topic}>{topic}</option>
                    ))}
                  </select>
                </Field>
              )}
              <button
                className="link"
                disabled={!filtered}
                onClick={() => setFilters(emptyFilters)}
              >
                Clear filters
              </button>
            </div>
          )}
          {rows.length ? (
            <Grid
              key={JSON.stringify([view, filters])}
              compactSort
              rows={rows}
              cols={[siteColumn, ...(observation ? observationColumns : checkColumns)]}
              initialSort={[{ id: "Visit date", desc: true }]}
              open={({ record }) => go(path + "/" + record.id)}
            />
          ) : (
            <Empty
              text={
                filtered
                  ? "No matching " + kind
                  : view === "drafts"
                    ? "No drafts to resume"
                    : view === "findings"
                      ? "No observations with findings"
                      : "No " + kind + " yet"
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
