"use client";

import { useState } from "react";
import {
  Activity,
  ArrowRight,
  CircleAlert,
  ClipboardList,
  FileCheck2,
  Files,
  HardHat,
  Info,
  Leaf,
  PanelsTopLeft,
  ShieldCheck,
  TrafficCone,
} from "lucide-react";
import { overview } from "@/lib/overview";
import {
  type Activity as Event,
  type Site,
  type Check,
  type Notice,
  average,
  within,
  day,
  fmt,
  pct,
} from "@/lib/store";
import { Card, Empty, Grid, Modal, SiteArt, go } from "./ui";

const categoryIcons = {
  "Health & Safety": HardHat,
  "Quality Assurance": ShieldCheck,
  Environmental: Leaf,
  "Document Control": Files,
  "Temporary Works": TrafficCone,
  "Commercial Checklist": ClipboardList,
  Scaffold: PanelsTopLeft,
  "Non-compliance notices": CircleAlert,
};

export function CategoryOverview({ stats, days }: { stats: ReturnType<typeof overview>; days: number }) {
  const [help, showHelp] = useState(false);
  return (
    <>
      <Card
        title="Records by category"
        className="categorycard"
        extra={
          <button
            className="icon"
            aria-label="How dashboard totals are calculated"
            onClick={() => showHelp(true)}
          >
            <Info />
          </button>
        }
      >
        <table
          className="categorytable"
          aria-label={"Category totals and marks for the last " + days + " days"}
        >
          <thead>
            <tr>
              <th scope="col">Category</th>
              <th scope="col">Total</th>
              <th scope="col">
                <i className="green" />
                Green
              </th>
              <th scope="col">
                <i className="amber" />
                Amber
              </th>
              <th scope="col">
                <i className="red" />
                Red
              </th>
            </tr>
          </thead>
          <tbody>
            {stats.rows.map(({ category, count, marks }) => {
              const Icon = categoryIcons[category];
              return (
                <tr key={category}>
                  <th scope="row">
                    <span>
                      <Icon aria-hidden="true" />
                      {category}
                    </span>
                  </th>
                  <td>{count.toLocaleString("en-GB")}</td>
                  {(["green", "amber", "red"] as const).map((tone) => (
                    <td key={tone} className={marks?.[tone] ? "" : "dim"}>
                      {marks ? marks[tone].toLocaleString("en-GB") : "—"}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
      <Card title="Marks & notices" className="measurecard" extra={<small>Last {days} days</small>}>
        <div className="measurelist">
          {stats.measures.map(({ label, count, reference, percent, tone }) => (
            <div className={"measure " + tone} key={label}>
              <div className="measurelabel">
                <i />
                {label}
              </div>
              <div className="between">
                <span>
                  <strong>{count.toLocaleString("en-GB")}</strong> / {reference}
                </span>
                <b>{percent.toLocaleString("en-GB")}%</b>
              </div>
              <div className="track" aria-hidden="true">
                <span style={{ width: Math.min(percent, 100) + "%" }} />
              </div>
            </div>
          ))}
        </div>
        <button className="donutfoot" onClick={() => go("/reports")}>
          View report summary <ArrowRight />
        </button>
      </Card>
      {help && (
        <Modal title="How totals are calculated" onClose={() => showHelp(false)}>
          <div className="stack">
            <p>
              Totals cover the selected sites and the last {days} days. Health & Safety includes
              completed inspections, observations and site setup checks. The Inspections card counts
              completed inspections only.
            </p>
            <p>
              Green, amber and red count answers scored 10, 5 and 0 respectively. Drafts, unanswered
              questions and items marked N/A are excluded.
            </p>
            <p>
              Notices count all notices issued in the period, including ones already closed. Open notices
              show all outstanding actions regardless of issue date.
            </p>
            <p>
              The percentages compare counts with the dashboard reference values. A full bar represents
              100%. The figure can exceed 100%.
            </p>
            <p>
              Categories without an editor show historical demo totals. A dash means marks don’t apply.
            </p>
          </div>
        </Modal>
      )}
    </>
  );
}

const address = (s: Site) => [s.address, s.city, s.postcode].filter(Boolean).join(", ");

export function SitePerformance({
  sites,
  checks,
  notices,
  days,
}: {
  sites: Site[];
  checks: Check[];
  notices: Notice[];
  days: number;
}) {
  const rows = sites.map((site) => ({
    site,
    score: average(checks.filter((c) => c.site === site.id && within(c.date, days))),
    open: notices.filter((n) => n.site === site.id && n.status !== "Closed").length,
  }));
  return (
    <Card
      title={
        <>
          Active sites <span className="sitecount">{sites.length}</span>
        </>
      }
      className="performancecard"
      extra={
        <button className="link" onClick={() => go("/sites")}>
          View all <ArrowRight />
        </button>
      }
    >
      <Grid
        rows={rows}
        size={5}
        open={({ site }) => go("/sites/" + site.id)}
        cols={[
          {
            name: "Site & address",
            value: ({ site }) => address(site),
            render: ({ site }) => (
              <div className="siteName">
                <SiteArt site={site} />
                <div>
                  <strong>{site.name}</strong>
                  <small>{address(site)}</small>
                </div>
              </div>
            ),
          },
          {
            name: "Progress",
            value: ({ site }) => site.progress,
            render: ({ site }) => (
              <div className="barwrap">
                <div className="track">
                  <span style={{ width: site.progress + "%" }} />
                </div>
                <b>{site.progress}%</b>
              </div>
            ),
          },
          {
            name: "Compliance",
            value: ({ score }) => score ?? -1,
            render: ({ score }) => (
              <span className="sitescore">
                <i
                  className={
                    score === null ? "muted" : score < 75 ? "red" : score < 90 ? "amber" : "green"
                  }
                />
                {pct(score)}
              </span>
            ),
          },
          { name: "Open actions", value: ({ open }) => open },
        ]}
      />
    </Card>
  );
}

export function RecentActivity({
  events,
  sites,
  checks,
}: {
  events: Event[];
  sites: Site[];
  checks: Check[];
}) {
  return (
    <Card title="Recent activity" className="activitycard" extra={<Activity className="dim" />}>
      {!events.length && <Empty text="No activity yet" />}
      {events.slice(0, 6).map((event, i) => {
        const site = sites.find((s) => s.id === event.site)!;
        const actor = event.actor ?? checks.find((c) => event.path === "/" + c.kind + "/" + c.id)?.by;
        const age = Math.round((Date.parse(day()) - Date.parse(event.date)) / 86400000);
        return (
          <button key={i} className="needrow" onClick={() => go(event.path)}>
            <span className="tile blue">
              <FileCheck2 />
            </span>
            <span className="growtxt">
              <b>{event.text}</b>
              <small>
                {actor && actor + " · "}
                {site.name} · {address(site)}
              </small>
            </span>
            <time dateTime={event.date + (event.time ? "T" + event.time : "")}>
              {fmt(event.date, false)}
              {event.time && " · " + event.time}
              <small>{age === 0 ? "Today" : age === 1 ? "Yesterday" : age + " days ago"}</small>
            </time>
          </button>
        );
      })}
    </Card>
  );
}
