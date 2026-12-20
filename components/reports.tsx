"use client";
import { useState } from "react";
import { ArrowRight, SlidersHorizontal } from "lucide-react";
import {
  day,
  fmt,
  useStore,
  complete,
  average,
  pct,
  getSite,
  overdue,
  Check as Record,
} from "@/lib/store";
import { modules, result } from "@/lib/checklists";
import {
  PageHead,
  Card,
  Tabs,
  Column,
  Grid,
  PDF,
  CSV,
  Bar,
  Empty,
  Modal,
  SearchBox,
  Badge,
  go,
} from "./ui";
import { NeedsAttention } from "./dashboard";

export default function Reports() {
  const db = useStore();
  const [finding, setFinding] = useState("All findings"),
    [actions, showActions] = useState("");
  const [tab, set] = useState("Summary"),
    [from, start] = useState(day(1 - db.period)),
    [to, end] = useState(day()),
    [scope, select] = useState(db.scope),
    [by, person] = useState(""),
    [type, choose] = useState(""),
    [query, search] = useState(""),
    [hide, exclude] = useState<string[]>([]),
    [options, toggle] = useState(false);
  const sites = db.sites.filter((s) => (scope ? s.id === scope : !s.archived));
  const all = db.checks.filter(
    (c) =>
      !c.draft &&
      sites.some((s) => s.id === c.site) &&
      (!by || by === c.lead) &&
      (!type || type === c.kind),
  );
  const checks = all.filter((c) => c.date >= from && c.date <= to);
  const notices = db.notices.filter(
    (n) =>
      sites.some((s) => s.id === n.site) &&
      n.date >= from &&
      n.date <= to &&
      (!by || n.assigned === by) &&
      (!type || all.some((c) => c.id === n.linked)),
  );
  const open = notices.filter((n) => n.status !== "Closed"),
    late = notices.filter(overdue);
  const score = average(checks);
  const red = (c: Record) => c.answers.filter((a) => a.mark === 0).length,
    amber = (c: Record) => c.answers.filter((a) => a.mark === 5).length;
  const total = (data: Record[], fn: (r: Record) => number) => data.reduce((s, c) => s + fn(c), 0);
  const bySite = tab === "Site performance",
    monthly = tab === "Monthly";
  const groups = monthly
    ? Array.from(new Set(checks.map((c) => c.date.slice(0, 7))))
        .sort()
        .reverse()
    : bySite
      ? sites.map((s) => s.id)
      : Array.from(new Set(checks.map((c) => c.lead)));
  const breakdown = groups
    .map((key) => {
      const data = checks.filter(
        (c) => (monthly ? c.date.slice(0, 7) : bySite ? c.site : c.lead) === key,
      );
      return {
        key,
        name: monthly
          ? new Date(key + "-01T12:00:00").toLocaleDateString("en-GB", {
              month: "long",
              year: "numeric",
            })
          : bySite
            ? getSite(key).name
            : key,
        checks: data.length,
        score: average(data),
        red: total(data, red),
        amber: total(data, amber),
        actions: open.filter(
          (n) => key === (monthly ? n.date.slice(0, 7) : bySite ? n.site : n.assigned),
        ).length,
      };
    })
    .sort((a, b) => (monthly ? 0 : (b.score ?? -1) - (a.score ?? -1)));
  const cols: Column<Record>[] = [
    { name: "Ref", value: (r) => r.id },
    { name: "Report date", value: (r) => r.date, render: (r) => fmt(r.date) },
    { name: "Site", value: (r) => getSite(r.site).name },
    { name: "Type", value: (r) => modules[r.kind].name },
    { name: "Amber", value: amber },
    { name: "Red", value: red },
    { name: "Score", value: (r) => pct(result(r.answers)) },
    { name: "Person in control", value: (r) => r.lead },
    { name: "Inspector", value: (r) => r.by },
  ];
  const visible = cols.filter((c) => !hide.includes(c.name));
  const searched = checks.filter(
    (c) =>
      (finding === "All findings" || (finding === "Red" ? red(c) : amber(c)) > 0) &&
      cols.some((col) => String(col.value(c)).toLowerCase().includes(query.toLowerCase())),
  );
  const summary = [
    ["Inspections", String(complete(checks).length)],
    ["Average inspection score", pct(score)],
    ["Observations", String(checks.filter((c) => c.kind === "observations").length)],
    ["Site setup checks", String(checks.filter((c) => c.kind === "setup").length)],
    ["Red findings", String(total(checks, red))],
    ["Amber findings", String(total(checks, amber))],
    ["Open notices", String(open.length)],
    ["Overdue actions", String(late.length)],
  ];
  const register = tab === "All reports",
    overview = tab === "Summary";
  const headers = overview
    ? ["Measure", "Result"]
    : register
      ? visible.map((c) => c.name)
      : [
          monthly ? "Month" : bySite ? "Site" : "Person",
          "Records",
          "Score",
          "Amber",
          "Red",
          "Open actions",
        ];
  const reportRows = overview
    ? summary
    : register
      ? searched.map((r) => visible.map((col) => String(col.value(r))))
      : breakdown.map((d) => [
          d.name,
          String(d.checks),
          pct(d.score),
          String(d.amber),
          String(d.red),
          String(d.actions),
        ]);
  const caption =
    (scope ? getSite(scope).name : "All active sites") + " · " + fmt(from) + " – " + fmt(to);
  function drill(key: string) {
    if (monthly) {
      start(key + "-01" > from ? key + "-01" : from);
      const next = new Date(key + "-01T12:00:00");
      next.setMonth(next.getMonth() + 1, 0);
      const last = key + "-" + next.getDate();
      end(last < to ? last : to);
    } else if (bySite) select(key);
    else person(key);
    set("All reports");
  }
  return (
    <>
      <PageHead title="Reports" info="Review safety performance and download reports.">
        <CSV name={"SHEQQ " + tab} rows={[headers, ...reportRows]} />
        <PDF title={tab + " - " + caption} headers={headers} rows={reportRows} />
      </PageHead>
      <Tabs
        items={["Summary", "All reports", "Site performance", "Person in control", "Monthly"]}
        value={tab}
        set={(val) => {
          set(val);
          search("");
          setFinding("All findings");
        }}
      />
      <div className="toolbar card reportfilter">
        <label>
          From
          <input
            type="date"
            value={from}
            max={to}
            onChange={(e) => e.target.value && start(e.target.value)}
          />
        </label>
        <label>
          To
          <input
            type="date"
            value={to}
            min={from}
            max={day()}
            onChange={(e) => e.target.value && end(e.target.value)}
          />
        </label>
        <label>
          Site
          <select value={scope} onChange={(e) => select(e.target.value)}>
            <option value="">All active sites</option>
            {db.sites.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Inspection type
          <select value={type} onChange={(e) => choose(e.target.value)}>
            <option value="">All types</option>
            {Object.entries(modules).map(([k, m]) => (
              <option key={k} value={k}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Person in control
          <select value={by} onChange={(e) => person(e.target.value)}>
            <option value="">All people</option>
            {Array.from(new Set(db.checks.map((c) => c.lead))).map((b) => (
              <option key={b}>{b}</option>
            ))}
          </select>
        </label>
        <button
          className="link"
          onClick={() => {
            start(day(1 - db.period));
            end(day());
            choose("");
            person("");
            select(db.scope);
            search("");
            setFinding("All findings");
          }}
        >
          Reset
        </button>
      </div>
      {from > to ? (
        <Empty text="Select a valid date range" />
      ) : overview ? (
        <>
          <Card
            title="Executive summary"
            className="padded"
            extra={
              <button className="link" onClick={() => set("All reports")}>
                View reports <ArrowRight />
              </button>
            }
          >
            <p>{caption}</p>
            <p className="summarytext">
              {checks.length} completed records
              {score !== null ? " with an average inspection score of " + pct(score) : ""}. {open.length}{" "}
              notices issued in this period remain open. {late.length} are overdue.
            </p>
            <div className="reportstats">
              {summary.map(([name, v], i) => (
                <button
                  key={name}
                  onClick={() => {
                    if (i < 6) {
                      choose(
                        (["inspections", "inspections", "observations", "setup"] as string[])[i] || type,
                      );
                      setFinding(i === 4 ? "Red" : i === 5 ? "Amber" : "All findings");
                      set("All reports");
                    } else showActions(name);
                  }}
                >
                  <small>{name}</small>
                  <b>{v}</b>
                </button>
              ))}
            </div>
          </Card>
          <div className="dashgrid" id="summary-actions">
            <Card
              title="Site scores"
              extra={
                <button className="link" onClick={() => set("Site performance")}>
                  League table <ArrowRight />
                </button>
              }
            >
              {sites
                .filter((s) => checks.some((c) => c.site === s.id))
                .slice(0, 5)
                .map((s) => (
                  <button
                    className="needrow"
                    key={s.id}
                    onClick={() => {
                      select(s.id);
                      set("All reports");
                    }}
                  >
                    <span className="growtxt">{s.name}</span>
                    <div style={{ width: "42%" }}>
                      <Bar value={average(checks.filter((c) => c.site === s.id))} />
                    </div>
                  </button>
                ))}
              {!checks.length && <Empty />}
            </Card>
            <NeedsAttention notices={notices} />
          </div>
        </>
      ) : register ? (
        <Card>
          <div className="toolbar">
            <SearchBox value={query} onChange={search} placeholder="Search reports…" />
            <select
              aria-label="Finding severity"
              value={finding}
              onChange={(e) => setFinding(e.target.value)}
            >
              <option>All findings</option>
              <option>Red</option>
              <option>Amber</option>
            </select>
            <button className="btn" onClick={() => toggle(true)}>
              <SlidersHorizontal />
              Columns
            </button>
          </div>
          <Grid rows={searched} cols={visible} open={(c) => go("/" + c.kind + "/" + c.id)} />
        </Card>
      ) : (
        <Card
          title={
            monthly
              ? "Monthly status reports"
              : bySite
                ? "Site league table"
                : "Performance by site lead"
          }
        >
          <Grid
            rows={breakdown}
            open={(d) => drill(d.key)}
            cols={[
              { name: headers[0], value: (d) => d.name },
              { name: "Records", value: (d) => d.checks },
              { name: "Score", value: (d) => d.score ?? -1, render: (d) => <Bar value={d.score} /> },
              { name: "Amber", value: (d) => d.amber },
              { name: "Red", value: (d) => d.red },
              { name: "Open actions", value: (d) => d.actions },
            ]}
          />
        </Card>
      )}
      {actions && (
        <Modal title={actions} onClose={() => showActions("")}>
          <div className="dialoglist">
            {(actions === "Overdue actions" ? late : open).map((n) => (
              <button key={n.id} onClick={() => go("/notices/" + n.id)}>
                <span>
                  {n.title}
                  <small>
                    {getSite(n.site).name} · {fmt(n.due)}
                  </small>
                </span>
                <Badge>{n.status}</Badge>
              </button>
            ))}
            {!(actions === "Overdue actions" ? late : open).length && <Empty />}
          </div>
        </Modal>
      )}
      {options && (
        <Modal title="Show columns" onClose={() => toggle(false)}>
          <div className="stack">
            {cols.map((c) => (
              <label className="actions" key={c.name}>
                <input
                  type="checkbox"
                  disabled={visible.length === 1 && !hide.includes(c.name)}
                  checked={!hide.includes(c.name)}
                  onChange={() =>
                    exclude(hide.includes(c.name) ? hide.filter((k) => k !== c.name) : [...hide, c.name])
                  }
                />
                {c.name}
              </label>
            ))}
          </div>
        </Modal>
      )}
    </>
  );
}
