"use client";

import { useState } from "react";
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CalendarClock,
  ChartNoAxesCombined,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Copy,
  Eye,
  Files,
  LayoutDashboard,
  MapPin,
  PenLine,
  TriangleAlert,
  UserRound,
  Users,
} from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { type Site, day, fmt, overdue, pct, update, useStore } from "@/lib/store";
import { sitePin, sitePerformance, siteRecords, type SiteRecords } from "@/lib/sites";
import { Badge, Card, Empty, Modal, SiteArt, go, toast } from "./ui";
import { MapView } from "./site-map";
import Checks from "./checks";
import Notices from "./notices";
import Rams from "./rams";
import { CheckRegister, NoticeRegister, RamsLibrary, SiteReports } from "./site-registers";

const tabs = [
  ["", "Overview", LayoutDashboard],
  ["inspections", "Inspections", ClipboardCheck],
  ["observations", "Observations", Eye],
  ["setup", "Site setup", ClipboardList],
  ["notices", "Notices", TriangleAlert],
  ["rams", "RAMS", Files],
  ["reports", "Reports", ChartNoAxesCombined],
] as const;
type Section = (typeof tabs)[number][0];

export function SiteDetail({
  site,
  mode,
  record,
  action,
}: {
  site: Site;
  mode?: string;
  record?: string;
  action?: string;
}) {
  const db = useStore();
  const data = siteRecords(db, site.id);
  const [dialog, show] = useState<"archive" | "map" | null>(null);
  const tab: Section = tabs.find(([key]) => key === mode)?.[0] ?? "";
  const base = "/sites/" + site.id;
  const archive = site.archived ? "Restore" : "Archive";

  const schedule = tab === "inspections" && record === "schedule" && !site.archived;
  if (!schedule && record && tab && tab !== "reports") {
    const exists = data[tab].some((row) => row.id === record);
    const canOpen = record === "new" ? !site.archived : exists;
    if (!canOpen)
      return (
        <Card>
          <Empty text="Record unavailable for this site">
            <button className="link" onClick={() => go(base + "/" + tab)}>
              Back to site
            </button>
          </Empty>
        </Card>
      );
    const props = { id: record, mode: action, siteId: site.id };
    if (tab === "notices") return <Notices {...props} />;
    if (tab === "rams") return <Rams {...props} />;
    return <Checks kind={tab} {...props} />;
  }

  function changeArchive() {
    db.patch({
      sites: update(db.sites, { ...site, archived: !site.archived }),
      scope: db.scope === site.id ? "" : db.scope,
    });
    go(site.archived ? "/sites" : "/sites/archived");
    toast(site.archived ? "Site restored" : "Site archived");
  }
  return (
    <div className="site-detail">
      <div className="between detail-tools">
        <div className="site-crumb">
          <button onClick={() => go(site.archived ? "/sites/archived" : "/sites")}>
            <ArrowLeft /> Sites
          </button>
          <ChevronRight />
          <span>{site.ref}</span>
        </div>
        <div className="actions">
          <button
            className="btn"
            aria-label={archive + " site"}
            title={archive + " site"}
            onClick={() => show("archive")}
          >
            {site.archived ? <ArchiveRestore /> : <Archive />}
            <span>{archive}</span>
          </button>
          <button
            className="btn"
            aria-label="Duplicate site"
            title="Duplicate site"
            onClick={() => go(base + "/copy")}
          >
            <Copy />
            <span>Duplicate</span>
          </button>
          <button className="btn primary" onClick={() => go(base + "/edit")}>
            <PenLine />
            Edit site
          </button>
        </div>
      </div>
      <Card className="site-profile">
        <div className="site-identity">
          <div className="site-portrait">
            <SiteArt site={site} />
          </div>
          <div className="site-info">
            <div className="site-title">
              <h1>{site.name}</h1>
              <Badge>{site.archived ? "Archived" : "Active"}</Badge>
            </div>
            <div className="site-address">
              <MapPin />
              <span>
                {site.address}, {site.city} {site.postcode}
              </span>
              {sitePin(site) && (
                <button className="link" onClick={() => show("map")}>
                  View on map
                </button>
              )}
            </div>
            <dl className="site-meta">
              <div>
                <dt>Site manager</dt>
                <dd>
                  <UserRound />
                  {site.lead}
                </dd>
              </div>
              <div>
                <dt>Project dates</dt>
                <dd>
                  <CalendarDays />
                  {fmt(site.start)} – {fmt(site.end)}
                </dd>
              </div>
              <div>
                <dt>Project progress</dt>
                <dd>
                  <span className="project-bar">
                    <span className="track">
                      <span style={{ width: site.progress + "%" }} />
                    </span>
                    <b>{site.progress}%</b>
                  </span>
                </dd>
              </div>
            </dl>
          </div>
        </div>
        <nav className="site-tabs" aria-label="Site sections">
          {tabs.map(([key, label, Icon]) => (
            <button
              key={key}
              aria-current={key === tab ? "page" : undefined}
              onClick={() => go(key ? base + "/" + key : base)}
            >
              <Icon />
              {label}
            </button>
          ))}
        </nav>
      </Card>
      {tab === "" ? (
        <Overview site={site} data={data} />
      ) : tab === "reports" ? (
        <SiteReports site={site} data={data} />
      ) : tab === "notices" ? (
        <NoticeRegister site={site} notices={data.notices} />
      ) : tab === "rams" ? (
        <RamsLibrary site={site} documents={data.rams} />
      ) : (
        <CheckRegister site={site} records={data[tab]} kind={tab} schedule={schedule} />
      )}
      {dialog === "map" && (
        <Modal title={site.name} onClose={() => show(null)}>
          <MapView sites={[site]} compact />
        </Modal>
      )}
      {dialog === "archive" && (
        <Modal title={archive + " " + site.name + "?"} onClose={() => show(null)}>
          <p>
            All linked records will be kept.{" "}
            {site.archived
              ? "The site will return to active projects."
              : "Archived sites are excluded from the active dashboard."}
          </p>
          <div className="actions mt-4">
            <button className="btn" onClick={() => show(null)}>
              Cancel
            </button>
            <button className="btn primary" onClick={changeArchive}>
              {archive} site
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function Overview({ site, data }: { site: Site; data: SiteRecords }) {
  const [days, setDays] = useState(0);
  const scores = sitePerformance(data.inspections, days);
  const base = "/sites/" + site.id;
  const next = data.visits[0];
  const view = (tab: string, label = "View all") => (
    <button className="link" onClick={() => go(base + "/" + tab)}>
      {label}
      <ArrowRight />
    </button>
  );
  return (
    <>
      <div className="project-overview">
        <Card
          className="site-graph"
          title="Inspection performance"
          extra={
            <label className="innerselect">
              <select
                aria-label="Inspection history"
                value={days}
                onChange={(e) => setDays(+e.target.value)}
              >
                <option value={0}>All time</option>
                <option value={30}>Last 30 days</option>
                <option value={90}>Last 90 days</option>
                <option value={365}>Last year</option>
              </select>
              <ChevronDown />
            </label>
          }
        >
          {scores.points.length ? (
            <>
              <div className="project-score">
                <strong>{pct(scores.average)}</strong>
                <span>
                  Average score · {scores.points.length}{" "}
                  {scores.points.length === 1 ? "inspection" : "inspections"}
                </span>
              </div>
              <div className="chartbox">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <AreaChart data={scores.points} margin={{ top: 10, right: 24, bottom: 0, left: 0 }}>
                    <defs>
                      <linearGradient id="siteFill" x1="0" x2="0" y1="0" y2="1">
                        <stop offset="0%" stopColor="var(--chart)" stopOpacity=".2" />
                        <stop offset="100%" stopColor="var(--chart)" stopOpacity=".01" />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} strokeDasharray="3 4" stroke="var(--line)" />
                    <XAxis
                      dataKey="date"
                      tickFormatter={(d) => fmt(d, false)}
                      minTickGap={24}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "var(--muted)", fontSize: 11 }}
                      tickMargin={9}
                    />
                    <YAxis
                      width={50}
                      domain={[(min: number) => Math.max(0, Math.floor((min - 2) / 5) * 5), 100]}
                      tickFormatter={(v) => v + "%"}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "var(--muted)", fontSize: 11 }}
                      tickMargin={8}
                    />
                    <Tooltip
                      content={({ active, payload }) =>
                        active && payload?.length ? (
                          <div className="charttip">
                            <small>
                              {payload[0].payload.id} · {fmt(payload[0].payload.date)}
                            </small>
                            <strong>{payload[0].value}%</strong> score
                          </div>
                        ) : null
                      }
                    />
                    <Area
                      dataKey="score"
                      type="monotone"
                      isAnimationActive={false}
                      fill="url(#siteFill)"
                      stroke="var(--chart)"
                      strokeWidth={2.5}
                      dot={
                        scores.points.length > 28
                          ? false
                          : { r: 3, strokeWidth: 1.7, fill: "var(--surface)" }
                      }
                      activeDot={{ r: 5 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </>
          ) : (
            <Empty text="No scored inspections in this period">
              {view("inspections", "Inspections")}
            </Empty>
          )}
        </Card>
        <div className="project-followup">
          <Card
            title={
              <>
                Open notices <span className="site-total">{data.open.length}</span>
              </>
            }
            extra={view("notices")}
          >
            {data.open.slice(0, 3).map((n) => (
              <button key={n.id} className="needrow" onClick={() => go(base + "/notices/" + n.id)}>
                <span className={"tile " + (overdue(n) ? "red" : "amber")}>
                  <TriangleAlert />
                </span>
                <span className="growtxt">
                  <b>{n.title}</b>
                  <small>
                    {n.assigned} · Due {fmt(n.due, false)}
                  </small>
                </span>
                <Badge>{overdue(n) ? "Overdue" : n.status}</Badge>
              </button>
            ))}
            {!data.open.length && <p className="pad dim">No open notices for this project.</p>}
          </Card>
          {!site.archived && (
            <button className="card visit-callout" onClick={() => go(base + "/inspections/schedule")}>
              <span className="tile blue">
                <CalendarClock />
              </span>
              <span className="growtxt">
                <small>{next && next.date < day() ? "Overdue visit" : "Next inspection"}</small>
                <b>{next ? fmt(next.date) + " · " + next.by : "Schedule a visit"}</b>
              </span>
              <ChevronRight />
            </button>
          )}
        </div>
      </div>
      <CheckRegister site={site} records={data.inspections} kind="inspections" recent />
      {site.team && (
        <div className="card project-team">
          <Users />
          <b>Personnel</b> {site.team}
        </div>
      )}
    </>
  );
}
