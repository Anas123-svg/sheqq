"use client";
import Schedule from "./schedule";
import { CategoryOverview, RecentActivity, SitePerformance } from "./overview";
import { overview } from "@/lib/overview";
import { MapView } from "./site-map";
import { useState } from "react";
import {
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";
import {
  ArrowRight,
  ArrowUpRight,
  ArrowDownRight,
  Building2,
  ClipboardCheck,
  ShieldCheck,
  TriangleAlert,
  ChevronDown,
  Clock3,
  Map,
} from "lucide-react";
import {
  useStore,
  within,
  complete,
  average,
  day,
  fmt,
  pct,
  overdue,
  getSite,
  inScope,
  Check,
  Notice,
  Site,
} from "@/lib/store";
import { go, Card, PageHead, Period, Empty } from "./ui";

function Spark({ values, uid }: { values: number[]; uid: number }) {
  const low = Math.min(...values),
    high = Math.max(...values);
  const pts = values.map((v, i) => [
    (i * 99) / (values.length - 1),
    30 - ((v - low) * 25) / (high - low || 1),
  ]);
  const d = pts
    .map(([x, y], i) =>
      !i
        ? "M0 " + y
        : "C" + (x - 3) + " " + pts[i - 1][1] + " " + (x - 5) + " " + y + " " + x + " " + y,
    )
    .join(" ");
  return (
    <svg className="spark" viewBox="0 0 100 40" aria-hidden="true">
      <defs>
        <linearGradient id={"spark" + uid} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".19" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={d + "V40H0Z"} fill={"url(#spark" + uid + ")"} />
      <path d={d} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}
export function Metrics({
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
  const curr = checks.filter((c) => within(c.date, days)),
    prev = checks.filter((c) => within(c.date, days, days));
  const openOn = (d: string) =>
    notices.filter((n) => n.date <= d && (!n.closed || n.closed > d)).length;
  const count = (d: string) => sites.filter((s) => s.start <= d).length;
  const chunks = Array.from({ length: 12 }, (_, i) => Math.round((days * (11 - i)) / 12));
  const metrics = [
    {
      label: "Active sites",
      icon: Building2,
      value: sites.length,
      delta: sites.length - count(day(-days)),
      link: "/sites",
      tone: "ink",
      values: chunks.map((d) => count(day(-d))),
    },
    {
      label: "Inspections",
      icon: ClipboardCheck,
      value: complete(curr).length,
      delta: complete(curr).length - complete(prev).length,
      link: "/inspections/period",
      tone: "purple",
      values: chunks.map(
        (d) => complete(checks.filter((c) => within(c.date, Math.ceil(days / 6), d))).length,
      ),
    },
    {
      label: "Compliance score",
      icon: ShieldCheck,
      value: pct(average(curr)),
      delta:
        average(curr) != null && average(prev) != null
          ? +(average(curr)! - average(prev)!).toFixed(1)
          : null,
      link: "/reports?days=" + days,
      tone: "pink",
      values: chunks.map(
        (d) => average(checks.filter((c) => within(c.date, Math.ceil(days / 12), d))) || 0,
      ),
    },
    {
      label: "Open notices",
      icon: TriangleAlert,
      value: notices.filter((n) => n.status !== "Closed").length,
      delta: openOn(day()) - openOn(day(-days)),
      link: "/notices/open",
      tone: "orange",
      values: chunks.map((d) => openOn(day(-d))),
    },
  ];
  return (
    <div className="metrics">
      {metrics.map(({ label, icon: Icon, value, delta, link, tone, values }, i) => (
        <button key={label} className={"card metric " + tone} onClick={() => go(link)}>
          <div className="metriclabel">
            <span className="tile">
              <Icon />
            </span>
            {label}
          </div>
          <div className="metricbody">
            <strong>{value}</strong>
            {Math.max(...values) > 0 && <Spark values={values} uid={i} />}
          </div>
          <div className="metricfoot">
            {delta != null && delta !== 0 ? (
              <span className={(i === 3 ? delta < 0 : delta > 0) ? "pos" : "neg"}>
                {delta < 0 ? <ArrowDownRight /> : <ArrowUpRight />}
                {Math.abs(delta)}
                {i === 2 ? " pts" : ""}
              </span>
            ) : (
              <span>{delta === 0 ? "No change" : "—"}</span>
            )}{" "}
            vs prior {days} days
          </div>
        </button>
      ))}
    </div>
  );
}
export function Trend({ checks, days }: { checks: Check[]; days: number }) {
  const [group, set] = useState("Auto");
  const width =
    group === "Weekly"
      ? 7
      : group === "Monthly"
        ? 30
        : days <= 7
          ? 1
          : days <= 30
            ? 2
            : days <= 90
              ? 7
              : 30;
  const data = Array.from({ length: Math.ceil(days / width) }, (_, i) => {
    const start = day(1 - days + i * width),
      end = day(Math.min(0, (i + 1) * width - days));
    const rows = checks.filter((c) => c.date >= start && c.date <= end);
    return {
      label: fmt(end, false),
      date: fmt(start, false) + (end === start ? "" : " – " + fmt(end, false)),
      score: average(rows),
    };
  });
  const min = Math.max(
    0,
    Math.min(70, ...data.map((x) => (x.score == null ? 100 : Math.floor(x.score / 10) * 10))),
  );
  return (
    <Card
      className="chartpanel"
      title="Compliance trend"
      extra={
        <label className="innerselect">
          <select aria-label="Trend interval" value={group} onChange={(e) => set(e.target.value)}>
            <option value="Auto">
              {days < 8 ? "Daily" : days <= 30 ? "2 days" : days <= 90 ? "7 days" : "30 days"}
            </option>
            <option>Weekly</option>
            <option>Monthly</option>
          </select>
          <ChevronDown />
        </label>
      }
    >
      <div className="chartlegend">
        <span>
          <i />
          Compliance score
        </span>
        <span>
          <i />
          Target (95%)
        </span>
      </div>
      {data.some((x) => x.score != null) ? (
        <div className="chartbox">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <AreaChart data={data} margin={{ top: 8, right: 24, bottom: 4, left: 0 }}>
              <defs>
                <linearGradient id="trendFill" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="var(--chart)" stopOpacity=".22" />
                  <stop offset="100%" stopColor="var(--chart)" stopOpacity=".012" />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 4" vertical={false} stroke="var(--line)" />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tickMargin={12}
                minTickGap={22}
                tick={{ fill: "var(--muted)", fontSize: 11 }}
              />
              <YAxis
                interval={0}
                width={49}
                axisLine={false}
                tickLine={false}
                tickMargin={9}
                tickFormatter={(v) => v + "%"}
                tick={{ fill: "var(--muted)", fontSize: 11 }}
                domain={[min, 100]}
                ticks={Array.from(
                  { length: 1 + (100 - min) / (min >= 60 ? 10 : 20) },
                  (_, i) => 100 - i * (min >= 60 ? 10 : 20),
                )}
              />
              <ReferenceLine
                y={95}
                stroke="var(--lavender)"
                strokeDasharray="5 5"
                strokeWidth={1.5}
              />
              <Tooltip
                content={({ active, payload }) =>
                  active && payload?.length ? (
                    <div className="charttip">
                      <small>{payload[0].payload.date}</small>
                      <b>{payload[0].value}%</b> compliance
                    </div>
                  ) : null
                }
              />
              <Area
                isAnimationActive={false}
                type="monotone"
                dataKey="score"
                stroke="var(--chart)"
                strokeWidth={3}
                fill="url(#trendFill)"
                connectNulls
                dot={data.filter((d) => d.score != null).length < 3 ? { r: 4 } : false}
                activeDot={{ r: 5, strokeWidth: 2 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <Empty text="No scored inspections" />
      )}
    </Card>
  );
}
export function ActionStatus({ notices }: { notices: Notice[] }) {
  const groups = [
    {
      label: "Closed",
      color: "var(--ink)",
      n: notices.filter((n) => n.status === "Closed").length,
      route: "closed",
    },
    {
      label: "On track",
      color: "var(--lavender)",
      n: notices.filter((n) => n.status !== "Closed" && !overdue(n)).length,
      route: "on-track",
    },
    {
      label: "Overdue",
      color: "var(--chart)",
      n: notices.filter(overdue).length,
      route: "overdue",
    },
  ];
  const total = notices.length;
  let offset = 0;
  return (
    <Card
      className="donutcard"
      title="Action status"
      extra={
        <button aria-label="All notices" className="icon" onClick={() => go("/notices")}>
          <ArrowUpRight />
        </button>
      }
    >
      <div className="donutinside">
        <button className="donut" onClick={() => go("/notices")}>
          <svg viewBox="0 0 136 136" aria-hidden="true">
            <circle cx="68" cy="68" r="57" fill="none" stroke="var(--line)" strokeWidth="16" />
            {groups.map((g) => {
              const size = total ? (g.n / total) * 100 : 0,
                start = offset;
              offset += size;
              return size > 0 ? (
                <circle
                  key={g.label}
                  cx="68"
                  cy="68"
                  r="57"
                  fill="none"
                  stroke={g.color}
                  strokeWidth="17"
                  pathLength={100}
                  strokeDasharray={Math.max(0.4, size - (size < 100 ? 1 : 0)) + " 100"}
                  strokeDashoffset={-start}
                  transform="rotate(-90 68 68)"
                />
              ) : null;
            })}
          </svg>
          <span>
            <strong>{total}</strong>Actions
          </span>
        </button>
        <div className="donutlegend">
          {groups.map((g) => (
            <button key={g.label} onClick={() => go("/notices/" + g.route)}>
              <i style={{ background: g.color }} />
              {g.label}
              <b>{g.n}</b>
            </button>
          ))}
        </div>
      </div>
      <button className="donutfoot" onClick={() => go("/notices/open")}>
        View all open actions <ArrowRight />
      </button>
    </Card>
  );
}
export function NeedsAttention({ notices, limit = 4 }: { notices: Notice[]; limit?: number }) {
  const items = notices
    .filter((n) => n.status !== "Closed")
    .sort((a, b) => a.due.localeCompare(b.due))
    .slice(0, limit);
  return (
    <Card
      title="Needs attention"
      extra={
        <button className="link" onClick={() => go("/notices/open")}>
          View all <ArrowRight />
        </button>
      }
    >
      {items.length ? (
        items.map((n) => (
          <button className="needrow" key={n.id} onClick={() => go("/notices/" + n.id)}>
            <span className={"tile " + (overdue(n) ? "red" : "orange")}>
              {overdue(n) ? <TriangleAlert /> : <Clock3 />}
            </span>
            <span className="growtxt">
              <b>{n.title}</b>
              <small>{getSite(n.site).name}</small>
            </span>
            <span className={overdue(n) ? "due late" : "due"}>
              {overdue(n)
                ? Math.round((Date.parse(day()) - Date.parse(n.due)) / 86400000) + "d overdue"
                : n.due === day()
                  ? "Today"
                  : fmt(n.due, false)}
            </span>
          </button>
        ))
      ) : (
        <Empty text="No outstanding actions" />
      )}
    </Card>
  );
}
export function Dashboard({ quickCreate }: { quickCreate: React.ReactNode }) {
  const db = useStore(),
    { period, profile } = db;
  const sites = db.sites.filter((s) => inScope(db, s.id)),
    checks = db.checks.filter((c) => inScope(db, c.site)),
    notices = db.notices.filter((n) => inScope(db, n.site)),
    summaries = db.summaries.filter((item) => inScope(db, item.site)),
    events = db.activities.filter((a) => inScope(db, a.site));
  return (
    <>
      <PageHead
        title="Dashboard"
        info={"Welcome back, " + profile.name.split(" ")[0] + ". Here’s your safety overview."}
      >
        <Period />
        {quickCreate}
      </PageHead>
      <Metrics days={period} sites={sites} checks={checks} notices={notices} />
      <div className="dashgrid">
        <Trend days={period} checks={checks} />
        <ActionStatus notices={notices} />
        <CategoryOverview stats={overview(checks, notices, summaries, period)} days={period} />
        <SitePerformance
          key={db.scope}
          sites={sites}
          checks={checks}
          notices={notices}
          days={period}
        />
        <Card
          className="locationcard"
          title="Project locations"
          extra={
            <button className="link" onClick={() => go("/sites/map")}>
              Site map <Map />
            </button>
          }
        >
          <MapView sites={sites} compact />
        </Card>
        <RecentActivity events={events} sites={sites} checks={checks} />
        <NeedsAttention notices={notices} limit={6} />
      </div>
      <Schedule summary />
    </>
  );
}
