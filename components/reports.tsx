"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  CalendarRange,
  ChartNoAxesCombined,
  FileDown,
  Files,
  RotateCcw,
  SlidersHorizontal,
  UsersRound,
} from "lucide-react";
import { useStore, type Notice } from "@/lib/store";
import {
  type ReportRange,
  rollingRange,
  initialRange,
  rangeQuery,
  daysRange,
  dayOptions,
} from "@/lib/report-dates";
import {
  type ReportView,
  type ReportFilters,
  defaultFilters,
  defaultRegister,
  reportData,
  reportViews,
  viewTable,
} from "@/lib/reports";
import { CSV, Modal, PageHead, go } from "./ui";
import { Deadline, NoticeStatus } from "./notice-ui";
import ReportGenerator, { ScopeFields } from "./report-generator";
import ReportPeriod from "./report-period";
import ReportSummary, { type Drill, type ShowNotices } from "./report-summary";
import { ReportRegister, ReportBreakdown } from "./report-tables";

const icons = [ChartNoAxesCombined, Files, Building2, UsersRound, CalendarRange];
type Selection = { view: ReportView; filters: ReportFilters; range: ReportRange };
export default function Reports({
  siteId,
  initialDays,
}: {
  siteId?: string;
  initialDays?: number;
}) {
  const db = useStore();
  const params = useSearchParams();
  const [initial] = useState<Selection>(() => {
    const days = siteId ? initialDays : Number(params.get("days"));
    const legacy = days !== undefined && (dayOptions.includes(days) || (!!siteId && days === 0));
    const fallback = legacy
      ? daysRange(
          days,
          days ? [] : [...db.checks, ...db.notices, ...db.rams].filter((r) => r.site === siteId),
        )
      : rollingRange(1);
    return {
      view: "Summary",
      range: initialRange(params, fallback),
      filters: { ...defaultFilters, site: siteId || db.scope },
    };
  });
  const [selection, select] = useState(initial);
  const { view, range, filters } = selection;
  const [origin, remember] = useState<Selection>();
  const [register, setRegister] = useState(defaultRegister);
  const [expanded, expand] = useState(false);
  const [generator, generate] = useState(false);
  const [dialog, present] = useState<{ title: string; notices: Notice[] }>();
  const r = reportData(db, range, filters);
  const table = viewTable(r, view, register);
  const filterCount = Object.values(filters).filter(Boolean).length;
  const show: ShowNotices = (title, notices) => present({ title, notices });
  function choose(next: Selection) {
    remember(undefined);
    select(next);
    if (next.view !== view) setRegister({ ...defaultRegister, hidden: register.hidden });
  }
  function switchTo(view: ReportView) {
    if (view === selection.view) return;
    choose({ ...(origin || selection), view });
    window.scrollTo(0, 0);
  }
  const drill: Drill = (patch = {}, dates = range, finding = defaultRegister.finding) => {
    remember(selection);
    select({ view: "All reports", range: dates, filters: { ...filters, ...patch } });
    setRegister({ ...defaultRegister, hidden: register.hidden, finding });
    window.scrollTo(0, 0);
  };
  const reset = () => {
    choose({ ...initial, view });
    setRegister(defaultRegister);
  };
  return (
    <div className="reports">
      <PageHead
        title="Reports"
        back={siteId && "/sites/" + siteId + "/reports" + rangeQuery(range)}
        info={
          r.caption +
          " · " +
          r.records.length +
          " completed " +
          (r.records.length === 1 ? "record" : "records") +
          " · " +
          r.open.length +
          " open " +
          (r.open.length === 1 ? "notice" : "notices")
        }
      >
        <CSV
          name={"SHEQ " + view + " " + range.from + " to " + range.to}
          label="Export CSV"
          rows={[table.headers, ...table.rows]}
        />
        <button className="btn primary" onClick={() => generate(true)}>
          <FileDown />
          Generate report
        </button>
      </PageHead>
      <section className="card rp-header">
        <nav className="rp-tabs" aria-label="Report views">
          {reportViews.map((name, i) => {
            const Icon = icons[i];
            return (
              <button
                key={name}
                aria-current={view === name ? "page" : undefined}
                onClick={() => switchTo(name)}
              >
                <Icon />
                {name}
              </button>
            );
          })}
        </nav>
        <div className="rp-options">
          <ReportPeriod range={range} onChange={(range) => choose({ ...selection, range })} />
          <button
            className="btn filtertoggle"
            aria-expanded={expanded}
            onClick={() => expand(!expanded)}
          >
            <SlidersHorizontal />
            Filters{filterCount > 0 && <span>{filterCount}</span>}
          </button>
        </div>
        {expanded && (
          <div className="rp-filters">
            <ScopeFields
              filters={filters}
              onChange={(filters) => choose({ ...selection, filters })}
            />
            <button className="link" onClick={reset}>
              <RotateCcw />
              Reset
            </button>
          </div>
        )}
      </section>
      {origin && (
        <button className="link rp-back" onClick={() => switchTo(origin.view)}>
          <ArrowLeft />
          Back to {origin.view.toLowerCase()}
        </button>
      )}
      {!r.records.length && !r.notices.length && (
        <div className="between card rp-empty">
          <p>No activity matches this period and selection.</p>
          <button
            className="link"
            onClick={() => {
              choose({ ...initial, view, range: rollingRange(6), filters: defaultFilters });
              setRegister(defaultRegister);
            }}
          >
            View six months across all sites
          </button>
        </div>
      )}
      {view === "Summary" ? (
        <ReportSummary report={r} drill={drill} show={show} switchTo={switchTo} />
      ) : view === "All reports" ? (
        <ReportRegister
          key={JSON.stringify([range, filters])}
          report={r}
          filters={register}
          set={setRegister}
        />
      ) : (
        <ReportBreakdown
          key={JSON.stringify([range, filters])}
          report={r}
          view={view}
          drill={drill}
          show={show}
        />
      )}
      {dialog && (
        <Modal title={dialog.title} onClose={() => present(undefined)}>
          <div className="rp-notices">
            {dialog.notices.map((n) => (
              <button className="rp-row" key={n.id} onClick={() => go("/notices/" + n.id)}>
                <span className="growtxt">
                  <b>{n.title}</b>
                  <small>
                    {n.id} · {r.projects.get(n.site)?.name}
                  </small>
                </span>
                <NoticeStatus status={n.status} />
                <Deadline n={n} />
              </button>
            ))}
          </div>
        </Modal>
      )}
      {generator && (
        <ReportGenerator
          current={r}
          view={view}
          register={register}
          onClose={() => generate(false)}
          onDownload={(report, format) => {
            if (format === "table") select({ view, range: report.range, filters: report.filters });
            else choose({ view: "Summary", range: report.range, filters: report.filters });
            generate(false);
          }}
        />
      )}
    </div>
  );
}
