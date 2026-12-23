"use client";

import { useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  CircleDashed,
  CircleMinus,
  FilePenLine,
  Flag,
  ListTree,
  OctagonAlert,
  PenLine,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  TriangleAlert,
  UserRound,
  UserRoundCheck,
  Users,
} from "lucide-react";
import {
  inspectionReport,
  inspectionResults,
  inspectionSections,
  markLabel,
  matchChecks,
  observationLabel,
  scoreTone,
  visitLabels,
  type VisitKind,
  type InspectionResult,
  type InspectionSection,
} from "@/lib/inspections";
import { type Check, type Notice, type Site, fmt, overdue, pct, useStore } from "@/lib/store";
import { Badge, Card, Empty, Photo, PDF, SearchBox, SiteArt, go } from "./ui";
import { signers } from "@/lib/signatures";
import { SignaturePreview } from "./signature-pad";
import { inspectionMetrics, MarkTotals, ScoreRing } from "./inspection-metrics";
import { CheckIndex } from "./check-index";

const outcomes = {
  Green: ["green", CheckCircle2],
  Amber: ["amber", TriangleAlert],
  Red: ["red", OctagonAlert],
  "N/A": ["muted", CircleMinus],
  Unanswered: ["muted", CircleDashed],
} as const;

function InspectionSummary({ record, site }: { record: Check; site: Site }) {
  const { score, answered, totals } = inspectionMetrics(record);
  const people = [
    [visitLabels(record.kind).person, record.by, UserRound],
    ["Person in control", record.lead, UserRoundCheck],
    ["In attendance", record.present, Users],
  ] as const;
  return (
    <Card className="inspection-summary">
      <div className="visit-profile">
        <div className="visit-title">
          <SiteArt site={site} />
          <div>
            <div className="visit-heading">
              <h1>
                {record.kind === "observations" ? "Site observation" : "Health & Safety inspection"}
              </h1>
              {record.draft ? (
                <span className="insstatus purple">
                  <FilePenLine /> Draft
                </span>
              ) : (
                <span className="insstatus green">
                  <CheckCircle2 /> Completed
                </span>
              )}
            </div>
            <div className="visit-project">
              <button
                className="link"
                title={"Open " + site.ref + " · " + site.city}
                onClick={() => go("/sites/" + site.id)}
              >
                {site.name} <ArrowUpRight />
              </button>
              <span>
                {site.city} · {site.ref}
              </span>
              <time dateTime={record.date}>
                <CalendarDays />
                {fmt(record.date)}
              </time>
            </div>
          </div>
        </div>
        <dl className="visit-team">
          {people.map(([title, name, Icon]) => (
            <div key={title}>
              <dt>{title}</dt>
              <dd>
                <Icon />
                {name || "—"}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="visit-metrics">
        <ScoreRing score={score} label={record.draft ? "Current score" : "Score"} />
        <div className="visit-totals">
          <div className="between">
            <span>Checks answered</span>
            <b>
              {answered} / {record.answers.length}
            </b>
          </div>
          <div className="visit-bar" aria-hidden>
            {totals.map(
              ({ tone, count }) =>
                count > 0 && <span key={tone} className={tone} style={{ flex: count }} />,
            )}
            {record.answers.length > answered && (
              <span style={{ flex: record.answers.length - answered }} />
            )}
          </div>
          <MarkTotals totals={totals} />
        </div>
      </div>
    </Card>
  );
}

function CheckRow({
  item,
  raise,
  observation = false,
}: {
  item: InspectionSection["checks"][number];
  raise?: string;
  observation?: boolean;
}) {
  const label = markLabel(item.mark);
  const [tone, Icon] = outcomes[label];
  return (
    <li className="review-check">
      <CheckIndex number={item.number} observation={observation} />
      <div className="check-copy">
        {item.name}
        {item.note && <p>{item.note}</p>}
        {item.photo && <Photo src={item.photo} title={item.number + ". " + item.name} />}
      </div>
      {item.finding && raise && (
        <button
          className="icon finding-notice"
          title={"Raise notice for " + item.name}
          aria-label={"Raise notice for " + item.name}
          onClick={() => go(raise + "?check=" + item.number)}
        >
          <Flag />
        </button>
      )}
      <span className={"check-outcome " + tone}>
        <Icon />
        {observation ? observationLabel(item.mark) : label}
        {!observation && item.mark != null && item.mark >= 0 && " · " + item.mark}
      </span>
    </li>
  );
}

function ObservationReview({ record, raise }: { record: Check; raise?: string }) {
  const [filter, setFilter] = useState<InspectionResult>("All checks");
  const sections = inspectionSections(record.answers, record.kind);
  const { title, checks, red, amber, answered } = sections[0];
  const visible = matchChecks(sections, "", filter)[0]?.visible || [];
  const options: [InspectionResult, string, number][] = [
    ["All checks", "All", checks.length],
    ["Findings", "Findings", red + amber],
    ["With photos", "Photos", checks.filter((item) => item.photo).length],
  ];
  if (answered < checks.length)
    options.push(["Unanswered", "Unanswered", checks.length - answered]);
  return (
    <Card className="review-list observation-review">
      <div className="between cdm-heading">
        <h2>
          <span className="tile pink">
            <ShieldCheck />
          </span>
          {title}
        </h2>
        <div className="cdm-options" role="group" aria-label="Filter checks">
          {options.map(([value, label, count]) => (
            <button key={value} aria-pressed={value === filter} onClick={() => setFilter(value)}>
              {label} <span>{count}</span>
            </button>
          ))}
        </div>
      </div>
      {visible.length ? (
        <ol>
          {visible.map((item) => (
            <CheckRow key={item.number} item={item} raise={raise} observation />
          ))}
        </ol>
      ) : (
        <Empty
          text={
            filter === "With photos" ? "No photos attached to checks" : "No red or amber findings"
          }
        >
          <button className="link" onClick={() => setFilter("All checks")}>
            Show all checks
          </button>
        </Empty>
      )}
    </Card>
  );
}

function ChecklistReview({ record, raise }: { record: Check; raise?: string }) {
  const sections = inspectionSections(record.answers);
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<InspectionResult>("All checks");
  const [expanded, setExpanded] = useState([0]);
  const toolbar = useRef<HTMLDivElement>(null);
  const filtered = !!query.trim() || result !== "All checks";
  const matches = matchChecks(sections, query, result);
  const count = matches.reduce((total, s) => total + s.visible.length, 0);
  const findings = sections.reduce((total, s) => total + s.amber + s.red, 0);
  const allOpen = matches.every((s) => expanded.includes(s.index));

  function filter(text: string, value: InspectionResult) {
    const list = toolbar.current?.parentElement;
    if (list && list.getBoundingClientRect().top < 0) list.scrollIntoView();
    setQuery(text);
    setResult(value);
    setExpanded(text.trim() || value !== "All checks" ? sections.map((s) => s.index) : [0]);
  }
  function jump(id: string) {
    if (id.startsWith("chapter-")) {
      const index = Number(id.split("-")[1]);
      if (!matches.some((s) => s.index === index)) filter("", "All checks");
      setExpanded([index]);
    }
    requestAnimationFrame(() => {
      const target = document.getElementById(id);
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: "start" });
    });
  }
  return (
    <Card className="review-list">
      <div className="review-tools" ref={toolbar}>
        <div className="between">
          <h2>
            Inspection checklist <span aria-live="polite">{count}</span>
          </h2>
          <div className="actions">
            <label className="jump-control">
              <ListTree />
              <span>Jump to section</span>
              <ChevronDown />
              <select aria-label="Jump to section" value="" onChange={(e) => jump(e.target.value)}>
                <option value="" disabled>
                  Jump to section
                </option>
                {sections.map((s) => (
                  <option key={s.index} value={"chapter-" + s.index}>
                    {s.index + 1}. {s.title}
                  </option>
                ))}
                <option value="linked-notices">Linked notices</option>
                <option value="visit-signoff">Notes &amp; sign-off</option>
              </select>
            </label>
            <button
              className="link expand-checks"
              disabled={!count}
              onClick={() => setExpanded(allOpen ? [] : matches.map((s) => s.index))}
            >
              {allOpen && count ? <ChevronsDownUp /> : <ChevronsUpDown />}
              {allOpen && count ? "Collapse all" : "Expand all"}
            </button>
          </div>
        </div>
        <div className="review-filters">
          <SearchBox
            value={query}
            onChange={(q) => filter(q, result)}
            placeholder="Search checks or comments…"
          />
          <label className="outcome-filter">
            <SlidersHorizontal />
            <select
              aria-label="Filter checks"
              value={result}
              onChange={(e) => filter(query, e.target.value as InspectionResult)}
            >
              {inspectionResults.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
            <ChevronDown />
          </label>
          <button
            className="btn findings-switch"
            aria-pressed={result === "Findings"}
            onClick={() => filter(query, result === "Findings" ? "All checks" : "Findings")}
          >
            <Flag />
            Findings <b>{findings}</b>
          </button>
        </div>
      </div>
      {matches.map((section) => {
        const open = expanded.includes(section.index);
        const region = "chapter-body-" + section.index;
        return (
          <div className="review-section" key={section.index}>
            <h3>
              <button
                id={"chapter-" + section.index}
                aria-expanded={open}
                aria-controls={region}
                onClick={() =>
                  setExpanded(
                    open
                      ? expanded.filter((i) => i !== section.index)
                      : [...expanded, section.index],
                  )
                }
              >
                <span className="chapterindex">{section.index + 1}</span>
                <span>{section.title}</span>
                <small>
                  {filtered
                    ? section.visible.length + " of " + section.checks.length
                    : section.answered + "/" + section.checks.length}
                </small>
                {!filtered && (
                  <strong className={scoreTone(section.score)}>{pct(section.score)}</strong>
                )}
                <ChevronDown />
              </button>
            </h3>
            <ol hidden={!open} id={region}>
              {open &&
                section.visible.map((item) => (
                  <CheckRow key={item.number} item={item} raise={raise} />
                ))}
            </ol>
          </div>
        );
      })}
      {!count && (
        <Empty text="No matching checks">
          <button className="link" onClick={() => filter("", "All checks")}>
            Clear filters
          </button>
        </Empty>
      )}
    </Card>
  );
}

function VisitNotes({ record }: { record: Check }) {
  return (
    <section className="card visit-notes" id="visit-signoff" tabIndex={-1}>
      <h2>Notes &amp; sign-off</h2>
      <dl>
        <div>
          <dt>{visitLabels(record.kind).comments}</dt>
          <dd>{record.notes || "No comments recorded."}</dd>
        </div>
        <div>
          <dt>Advisory</dt>
          <dd>{record.advice || "No advisory recorded."}</dd>
        </div>
      </dl>
      {record.photo && <Photo src={record.photo} title="Visit evidence" />}
      <dl className="signatures">
        {signers.map(({ role, name, ink }) => (
          <div key={role}>
            <dt>{role}</dt>
            <dd>
              {record[name].trim() || "Awaiting sign-off"}
              {record[name].trim() ? <CheckCircle2 aria-label="Signed" /> : <CircleDashed />}
            </dd>
            {!!record[ink]?.length && (
              <dd>
                <SignaturePreview role={role} strokes={record[ink]} />
              </dd>
            )}
          </div>
        ))}
      </dl>
    </section>
  );
}

function LinkedNotices({
  linked,
  path,
  raise,
  record,
}: {
  linked: Notice[];
  path: string;
  raise?: string;
  record: Check;
}) {
  return (
    <section className="card review-notices" id="linked-notices" tabIndex={-1}>
      <div className="between">
        <h2>
          Linked notices <span>{linked.length}</span>
        </h2>
        {raise && (
          <button className="link" onClick={() => go(raise)}>
            <Plus />
            Raise notice
          </button>
        )}
      </div>
      {linked.map((n) => (
        <button className="linked-notice" key={n.id} onClick={() => go(path + "/" + n.id)}>
          <span className="between">
            <small>{n.id}</small>
            <Badge>{overdue(n) ? "Overdue" : n.status}</Badge>
          </span>
          <span>
            {n.title}
            <ChevronRight />
          </span>
          <small>
            {n.assigned} · {n.status === "Closed" ? "Closed " + fmt(n.closed) : "Due " + fmt(n.due)}
          </small>
        </button>
      ))}
      {!linked.length && (
        <p>
          {record.draft
            ? "Complete this " + visitLabels(record.kind).name.toLowerCase() + " to raise a notice."
            : "No notices linked to this " + visitLabels(record.kind).name.toLowerCase() + "."}
        </p>
      )}
    </section>
  );
}

export default function VisitDetail({
  id,
  siteId,
  kind,
}: {
  id: string;
  siteId?: string;
  kind: VisitKind;
}) {
  const { checks, sites, notices } = useStore();
  const { name } = visitLabels(kind);
  const observation = kind === "observations";
  const record = checks.find(
    (c) => c.id === id && c.kind === kind && (!siteId || siteId === c.site),
  );
  const site = sites.find((s) => s.id === record?.site);
  const base = siteId ? "/sites/" + siteId : "";
  const path = base + "/" + kind;
  if (!record || !site)
    return (
      <Empty text={name + " unavailable"}>
        <button className="link" onClick={() => go(path)}>
          Back to {kind}
        </button>
      </Empty>
    );
  const linked = notices.filter((n) => n.site === site.id && n.linked === id);
  const raise = !record.draft && !site.archived ? base + "/notices/new/" + id : undefined;
  return (
    <div className="inspection-detail">
      <div className="between review-top">
        <div className="site-crumb">
          <button onClick={() => go(path)}>
            <ArrowLeft /> {name}s
          </button>
          <ChevronRight />
          <span>{id}</span>
        </div>
        <div className="actions">
          <PDF
            title={name + " " + id + (record.draft ? " - Draft" : "")}
            label="Download PDF"
            {...inspectionReport(record, site, linked)}
          />
          <button className="btn primary" onClick={() => go(path + "/" + id + "/edit")}>
            <PenLine />
            {record.draft ? "Resume draft" : "Edit " + name.toLowerCase()}
          </button>
        </div>
      </div>
      <InspectionSummary record={record} site={site} />
      <div className="review-layout">
        {observation ? (
          <ObservationReview record={record} raise={raise} />
        ) : (
          <ChecklistReview record={record} raise={raise} />
        )}
        <aside>
          <LinkedNotices path={base + "/notices"} linked={linked} raise={raise} record={record} />
          <VisitNotes record={record} />
        </aside>
      </div>
    </div>
  );
}
