"use client";

import {
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Clock3,
  Eye,
  ShieldCheck,
  TriangleAlert,
  CircleAlert,
  ClipboardList,
} from "lucide-react";
import { type Notice, fmt, pct } from "@/lib/store";
import {
  type Report,
  type ReportFilters,
  type ReportView,
  activity,
  breakdown,
} from "@/lib/reports";
import { type ReportRange, rangeLabel } from "@/lib/report-dates";
import { scoreTone } from "@/lib/inspections";
import { Bar, Card, Empty, SiteName, go } from "./ui";
import { Deadline } from "./notice-ui";

export type Drill = (
  filters?: Partial<ReportFilters>,
  range?: ReportRange,
  finding?: string,
) => void;
export type ShowNotices = (title: string, notices: Notice[]) => void;

function ActivityChart({ report, drill }: { report: Report; drill: Drill }) {
  const buckets = activity(report);
  const step = Math.max(1, Math.ceil(Math.max(...buckets.map((b) => b.count)) / 4));
  const peak = step * 4;
  const series = [
    ["inspections", "Inspections", "pink"],
    ["observations", "Observations", "purple"],
    ["setup", "Site setup", "ink"],
  ] as const;
  return (
    <Card
      className="rp-activity"
      title={
        <>
          Completed records <span className="sitecount">{report.records.length}</span>
        </>
      }
      extra={
        <button className="link" onClick={() => drill()}>
          View all <ArrowRight />
        </button>
      }
    >
      {report.records.length ? (
        <>
          <div className="rp-legend">
            {series.map(([key, label, tone]) => (
              <span className={tone} key={key}>
                <i />
                {label}
              </span>
            ))}
          </div>
          <div className="rp-plot" role="group" aria-label="Completed records by date">
            <div className="rp-gridlines" aria-hidden>
              {[4, 3, 2, 1, 0].map((n) => (
                <span key={n}>{step * n}</span>
              ))}
            </div>
            <div className={"rp-bars" + (buckets.length > 7 ? " dense" : "")}>
              {buckets.map((bucket, i) => {
                const label =
                  bucket.range.from === bucket.range.to
                    ? fmt(bucket.range.from)
                    : rangeLabel(bucket.range);
                return (
                  <button
                    key={bucket.range.from}
                    className={
                      i < buckets.length / 3 ? "first" : i >= (buckets.length * 2) / 3 ? "last" : ""
                    }
                    aria-label={
                      label +
                      " · " +
                      bucket.count +
                      " completed · " +
                      series.map(([key, name]) => name + " " + bucket[key]).join(", ")
                    }
                    onClick={() => drill({}, bucket.range)}
                    disabled={!bucket.count}
                  >
                    <span className="rp-bar">
                      {series.map(
                        ([key, , tone]) =>
                          bucket[key] > 0 && (
                            <span
                              key={key}
                              className={tone}
                              style={{ height: (100 * bucket[key]) / peak + "%" }}
                            />
                          ),
                      )}
                    </span>
                    <span className="rp-axis">{bucket.label}</span>
                    <span className="rp-tip" aria-hidden>
                      <b>{label}</b>
                      {series.map(([key, name, tone]) => (
                        <span className={tone} key={key}>
                          <i />
                          {name}
                          <b>{bucket[key]}</b>
                        </span>
                      ))}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      ) : (
        <Empty text="No completed records in this period" />
      )}
    </Card>
  );
}

type Props = {
  report: Report;
  drill: Drill;
  show: ShowNotices;
  switchTo: (view: ReportView) => void;
};
export default function ReportSummary({ report: r, drill, show, switchTo }: Props) {
  const metrics = [
    ["Inspection score", pct(r.score), ShieldCheck, "pink", "inspections", r.score !== null],
    ["Inspections", r.inspections, ClipboardCheck, "blue", "inspections", r.inspections > 0],
    ["Observations", r.observations, Eye, "purple", "observations", r.observations > 0],
    ["Site setup checks", r.setup, CheckCircle2, "green", "setup", r.setup > 0],
  ] as const;
  const findings = [
    ["Red findings", r.red, CircleAlert, "red", () => drill({}, r.range, "Red")],
    ["Amber findings", r.amber, TriangleAlert, "amber", () => drill({}, r.range, "Amber")],
    ["Open notices", r.open.length, ClipboardList, "blue", () => show("Open notices", r.open)],
    ["Overdue actions", r.late.length, Clock3, "red", () => show("Overdue actions", r.late)],
  ] as const;
  const scores = breakdown(r, "Site performance")
    .filter((g) => g.score !== null)
    .slice(0, 5);
  return (
    <>
      <div className="rp-metrics" role="group" aria-label="Executive summary">
        {metrics.map(([label, value, Icon, tone, kind, enabled]) => (
          <button
            key={label}
            disabled={!enabled}
            className={"card rp-metric " + tone}
            onClick={() => drill({ kind })}
          >
            <span className="tile">
              <Icon />
            </span>
            <span>
              <small>{label}</small>
              <strong>{value}</strong>
            </span>
            {label === "Inspection score" && r.score !== null ? (
              <svg aria-hidden viewBox="0 0 44 44" className={"rp-ring " + scoreTone(r.score)}>
                <circle cx="22" cy="22" r="18" />
                <circle
                  cx="22"
                  cy="22"
                  r="18"
                  pathLength="100"
                  strokeDasharray={r.score + " 100"}
                />
              </svg>
            ) : (
              enabled && <ChevronRight />
            )}
          </button>
        ))}
      </div>
      <div className="rp-panels">
        <ActivityChart report={r} drill={drill} />
        <Card title="Findings & notices" className="rp-findings">
          {findings.map(([label, count, Icon, tone, open]) => (
            <button key={label} className={"rp-row " + tone} onClick={open} disabled={!count}>
              <span className="tile">
                <Icon />
              </span>
              {label}
              <b>{count}</b>
              {!!count && <ChevronRight />}
            </button>
          ))}
        </Card>
      </div>
      <div className="rp-panels even">
        <Card
          title="Site scores"
          extra={
            <button className="link" onClick={() => switchTo("Site performance")}>
              View ranking <ArrowRight />
            </button>
          }
        >
          {scores.length ? (
            scores.map((g) => (
              <button
                key={g.key}
                className="rp-row rp-score"
                onClick={() => drill({ site: g.key, kind: "inspections" })}
              >
                <SiteName site={g.site!} art />
                <Bar value={g.score} />
                <ChevronRight />
              </button>
            ))
          ) : (
            <Empty text="No scored inspections" />
          )}
        </Card>
        <Card
          title="Needs attention"
          extra={
            !!r.open.length && (
              <button className="link" onClick={() => show("Open notices", r.open)}>
                View all <ArrowRight />
              </button>
            )
          }
        >
          {r.open.length ? (
            r.open.slice(0, 5).map((n) => (
              <button className="rp-row" key={n.id} onClick={() => go("/notices/" + n.id)}>
                <span className="growtxt">
                  <b>{n.title}</b>
                  <small>
                    {r.projects.get(n.site)?.name} · {n.assigned}
                  </small>
                </span>
                <Deadline n={n} />
                <ChevronRight />
              </button>
            ))
          ) : (
            <Empty text="No outstanding notices" />
          )}
        </Card>
      </div>
      <small className="rp-note">
        Scores average completed inspections. Findings count individual red and amber answers.
        Notice status is current for notices issued in this period.
      </small>
    </>
  );
}
