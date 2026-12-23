"use client";
import { useState, type ReactNode } from "react";
import { ChevronDown, Columns3, ListFilter, UserRound, CalendarDays } from "lucide-react";
import { fmt, pct } from "@/lib/store";
import { scoreTone } from "@/lib/inspections";
import {
  type GroupRow,
  type GroupView,
  type RegisterFilters,
  type Report,
  type ReportRow,
  registerRows,
  breakdown,
  monthRange,
  reportColumns,
  defaultRegister,
} from "@/lib/reports";
import { type Column, Badge, Bar, Card, Empty, Grid, Modal, SearchBox, SiteName, go } from "./ui";
import { type Drill, type ShowNotices } from "./report-summary";

function cell(label: string, value: ReactNode) {
  return (
    <span className="rp-cell">
      <small>{label}</small>
      {value}
    </span>
  );
}
function mark(count: number, tone: string) {
  return (
    <span className={"rp-mark " + tone}>
      <i />
      {count}
    </span>
  );
}
function rowValue(row: ReportRow, name: string, value: string) {
  switch (name) {
    case "Report date":
      return fmt(value);
    case "Site":
      return <SiteName site={row.site} />;
    case "Score":
      return <Badge tone={scoreTone(row.score)}>{pct(row.score)}</Badge>;
    case "Amber":
      return mark(row.amber, "amber");
    case "Red":
      return mark(row.red, "red");
    case "Ref":
      return <b>{value}</b>;
    default:
      return value;
  }
}
type RegisterProps = {
  report: Report;
  filters: RegisterFilters;
  set: (filters: RegisterFilters) => void;
};
export function ReportRegister({ report, filters, set }: RegisterProps) {
  const [options, toggle] = useState(false);
  const { query, finding, hidden } = filters;
  const cols: Column<ReportRow>[] = reportColumns
    .filter(([name]) => !hidden.includes(name))
    .map(([name, get]) => ({
      name,
      value: (r) =>
        name === "Score"
          ? (r.score ?? -1)
          : name === "Red" || name === "Amber"
            ? Number(get(r))
            : get(r),
      render: (r) => cell(name, rowValue(r, name, get(r))),
    }));
  const rows = registerRows(report.records, filters);
  return (
    <Card className="rp-table">
      <div className="registertools">
        <h2>
          All reports <span className="sitecount">{rows.length}</span>
        </h2>
        <SearchBox
          value={query}
          onChange={(query) => set({ ...filters, query })}
          placeholder="Search reports…"
        />
        <label className="period">
          <ListFilter />
          <select
            aria-label="Finding severity"
            value={finding}
            onChange={(e) => set({ ...filters, finding: e.target.value })}
          >
            <option>All findings</option>
            <option>Red</option>
            <option>Amber</option>
          </select>
          <ChevronDown />
        </label>
        <button className="btn" onClick={() => toggle(true)}>
          <Columns3 />
          Columns{hidden.length > 0 && " (" + cols.length + ")"}
        </button>
      </div>
      {rows.length ? (
        <Grid
          rows={rows}
          cols={cols}
          compactSort
          key={JSON.stringify(filters)}
          openLabel={({ check }) => "Open " + check.id}
          open={({ check }) => go("/" + check.kind + "/" + check.id)}
        />
      ) : (
        <Empty text="No matching reports">
          {(query || finding !== defaultRegister.finding) && (
            <button className="link" onClick={() => set({ ...defaultRegister, hidden })}>
              Clear search and severity
            </button>
          )}
        </Empty>
      )}
      {options && (
        <Modal title="Report columns" onClose={() => toggle(false)}>
          <div className="rp-columns">
            {reportColumns.map(([name]) => (
              <label key={name}>
                <input
                  type="checkbox"
                  disabled={cols.length === 1 && !hidden.includes(name)}
                  checked={!hidden.includes(name)}
                  onChange={() =>
                    set({
                      ...filters,
                      hidden: hidden.includes(name)
                        ? hidden.filter((h) => h !== name)
                        : [...hidden, name],
                    })
                  }
                />
                {name}
              </label>
            ))}
          </div>
          <div className="between rp-foot">
            <button className="link" onClick={() => set({ ...filters, hidden: [] })}>
              Show all columns
            </button>
            <button className="btn primary" onClick={() => toggle(false)}>
              Done
            </button>
          </div>
        </Modal>
      )}
    </Card>
  );
}

type BreakdownProps = { report: Report; view: GroupView; drill: Drill; show: ShowNotices };
export function ReportBreakdown({ report, view, drill, show }: BreakdownProps) {
  const rows = breakdown(report, view);
  const monthly = view === "Monthly",
    sites = view === "Site performance";
  const first = monthly ? "Month" : sites ? "Site" : "Person";
  function inspect(r: GroupRow) {
    if (!r.count && r.actions.length) return show(r.name + " · Open actions", r.actions);
    if (monthly) drill({}, monthRange(report.range, r.key));
    else drill(sites ? { site: r.key } : { person: r.key });
  }
  const cols: Column<GroupRow>[] = [
    {
      name: first,
      value: (r) => (monthly ? r.key : r.name),
      render: (r) =>
        cell(
          first,
          r.site ? (
            <SiteName site={r.site} art />
          ) : (
            <span className="rp-group-name">
              <span className="tile blue">{monthly ? <CalendarDays /> : <UserRound />}</span>
              {r.name}
            </span>
          ),
        ),
    },
    { name: "Records", value: (r) => r.count, render: (r) => cell("Records", r.count) },
    {
      name: "Inspection score",
      value: (r) => r.score ?? -1,
      render: (r) => cell("Inspection score", <Bar value={r.score} />),
    },
    { name: "Amber", value: (r) => r.amber, render: (r) => cell("Amber", mark(r.amber, "amber")) },
    { name: "Red", value: (r) => r.red, render: (r) => cell("Red", mark(r.red, "red")) },
    {
      name: "Open actions",
      value: (r) => r.actions.length,
      render: (r) =>
        cell(
          "Open actions",
          r.actions.length ? (
            <button
              className="link"
              aria-label={
                r.name +
                " · " +
                r.actions.length +
                (r.actions.length === 1 ? " open action" : " open actions")
              }
              onClick={(e) => {
                e.stopPropagation();
                show(r.name + " · Open actions", r.actions);
              }}
            >
              {r.actions.length}
            </button>
          ) : (
            "0"
          ),
        ),
    },
  ];
  return (
    <Card
      className="rp-table rp-groups"
      title={
        <>
          {monthly ? "Monthly reports" : sites ? "Site ranking" : "Performance by person"}{" "}
          <span className="sitecount">{rows.length}</span>
        </>
      }
    >
      <Grid
        key={view}
        rows={rows}
        cols={cols}
        compactSort
        open={inspect}
        openLabel={(r) => "View " + r.name}
      />
    </Card>
  );
}
