"use client";
import { useState } from "react";
import {
  ArrowRight,
  Check,
  CircleCheck,
  ClipboardClock,
  FilePenLine,
  Files,
  FolderOpen,
  LayoutTemplate,
  PaintRoller,
  PanelsTopLeft,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Zap,
  House,
  Layers,
  FileText,
} from "lucide-react";
import { type Rams, type Site, fmt, templates } from "@/lib/store";
import { blankFilters, categoryOf, filterDocuments, ramsCsv } from "@/lib/rams";
import {
  Card,
  CSV,
  Empty,
  Field,
  Grid,
  PageHead,
  SearchBox,
  SiteName,
  go,
  type Column,
} from "./ui";
import { RamsStatus } from "./rams-ui";

const views = [
  ["", "All documents", Files, "pink"],
  ["Draft", "Drafts", FilePenLine, "blue"],
  ["In review", "In review", ClipboardClock, "amber"],
  ["Approved", "Approved", CircleCheck, "green"],
] as const;
const trades = [
  [PanelsTopLeft, "purple"],
  [PaintRoller, "pink"],
  [Layers, "blue"],
  [Zap, "amber"],
  [House, "green"],
] as const;
function TradeIcon({ category }: { category: string }) {
  const [Icon, tone] = trades[templates.findIndex(([name]) => name === category)] || [
    FileText,
    "blue",
  ];
  return (
    <span className={"tile " + tone}>
      <Icon />
    </span>
  );
}

type Row = ReturnType<typeof filterDocuments>[number];
const columns: Column<Row>[] = [
  {
    name: "Document",
    value: ({ doc }) => doc.title,
    render: ({ doc }) => (
      <div className="rm-docname">
        <TradeIcon category={categoryOf(doc)} />
        <div>
          <b>{doc.title}</b>
          <small>
            {doc.id} <span>·</span> v{doc.version}
            {doc.generator === "Browser AI" && <Sparkles aria-label="AI assisted" />}
          </small>
        </div>
      </div>
    ),
  },
  {
    name: "Project site",
    value: ({ site }) => site.name,
    render: ({ site }) => <SiteName site={site} art />,
  },
  { name: "Contractor", value: ({ doc }) => doc.contractor || "—" },
  {
    name: "Author",
    value: ({ doc }) => doc.by,
    render: ({ doc }) => (
      <span className="inspector">
        <span aria-hidden>
          {doc.by
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((s) => s[0])
            .join("")
            .toUpperCase()}
        </span>
        {doc.by}
      </span>
    ),
  },
  {
    name: "Updated",
    value: ({ doc }) => doc.date,
    render: ({ doc }) => <time dateTime={doc.date}>{fmt(doc.date)}</time>,
  },
  {
    name: "Status",
    value: ({ doc }) => doc.status,
    render: ({ doc }) => <RamsStatus status={doc.status} />,
  },
];

export default function RamsRegister({ documents, sites }: { documents: Rams[]; sites: Site[] }) {
  const [library, setLibrary] = useState(true);
  const [filters, change] = useState(blankFilters);
  const [more, expand] = useState(false);
  const set = (values: Partial<typeof filters>) => change((f) => ({ ...f, ...values }));
  const rows = filterDocuments(documents, sites, filters);
  const count = [filters.site, filters.category, filters.days].filter(Boolean).length;
  const filtered = !!(count || filters.search.trim() || filters.status);
  const categories = Array.from(new Set(documents.map(categoryOf))).sort();
  return (
    <>
      <PageHead title="RAMS" info="Risk assessments and method statements">
        <button className="btn" onClick={() => go("/rams/new")}>
          <Plus />
          New RAMS
        </button>
        <button className="btn primary" onClick={() => go("/rams/new/ai")}>
          <Sparkles />
          Generate with AI
        </button>
      </PageHead>
      <div className="inspectionviews" role="group" aria-label="Document status">
        {views.map(([key, label, Icon, tone]) => (
          <button
            key={key}
            className={"card inspectionview " + tone}
            aria-pressed={library && filters.status === key}
            onClick={() => {
              setLibrary(true);
              set({ status: key });
            }}
          >
            <span className="tile">
              <Icon />
            </span>
            <span>
              {label}
              <strong>{documents.filter((d) => !key || d.status === key).length}</strong>
            </span>
            {library && filters.status === key && <Check className="viewcheck" />}
          </button>
        ))}
      </div>
      <Card className="rm-register">
        <div className="registertools">
          <nav className="rm-views" aria-label="RAMS views">
            <button aria-pressed={library} onClick={() => setLibrary(true)}>
              <FolderOpen />
              Document library <span aria-live="polite">{rows.length}</span>
            </button>
            <button aria-pressed={!library} onClick={() => setLibrary(false)}>
              <LayoutTemplate />
              Templates <span>{templates.length}</span>
            </button>
          </nav>
          {library && (
            <>
              <SearchBox
                value={filters.search}
                onChange={(search) => set({ search })}
                placeholder="Search documents…"
              />
              <button
                className="btn filtertoggle"
                aria-expanded={more}
                onClick={() => expand(!more)}
              >
                <SlidersHorizontal />
                Filters{count > 0 && <span>{count}</span>}
              </button>
              <CSV name="SHEQ RAMS register" label="Export CSV" rows={ramsCsv(rows)} />
            </>
          )}
        </div>
        {library ? (
          <>
            {more && (
              <div className="registerfilters">
                {sites.length > 1 && (
                  <Field label="Project site">
                    <select value={filters.site} onChange={(e) => set({ site: e.target.value })}>
                      <option value="">All sites</option>
                      {sites.map((s) => (
                        <option value={s.id} key={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                )}
                <Field label="Work category">
                  <select
                    value={filters.category}
                    onChange={(e) => set({ category: e.target.value })}
                  >
                    <option value="">All categories</option>
                    {categories.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Last updated">
                  <select value={filters.days} onChange={(e) => set({ days: +e.target.value })}>
                    <option value="0">All dates</option>
                    {[7, 30, 90, 365].map((n) => (
                      <option key={n} value={n}>
                        Last {n} days
                      </option>
                    ))}
                  </select>
                </Field>
                <button className="link" disabled={!filtered} onClick={() => change(blankFilters)}>
                  Clear filters
                </button>
              </div>
            )}
            {rows.length ? (
              <Grid
                key={JSON.stringify(filters)}
                rows={rows}
                cols={columns}
                compactSort
                initialSort={[{ id: "Updated", desc: true }]}
                openLabel={({ doc }) => "Open " + doc.id + " · " + doc.title}
                open={({ doc }) => go("/rams/" + doc.id)}
              />
            ) : (
              <Empty text={filtered ? "No matching documents" : "No RAMS documents yet"}>
                {filtered ? (
                  <button className="link" onClick={() => change(blankFilters)}>
                    Clear filters
                  </button>
                ) : (
                  <button className="link" onClick={() => setLibrary(false)}>
                    Browse templates
                  </button>
                )}
              </Empty>
            )}
          </>
        ) : (
          <div className="rm-templates">
            {templates.map(([name, description], i) => (
              <button key={name} onClick={() => go("/rams/new/template" + i)}>
                <TradeIcon category={name} />
                <h3>{name}</h3>
                <p>{description}</p>
                <span className="link">
                  Use template <ArrowRight />
                </span>
              </button>
            ))}
            <button className="rm-custom" onClick={() => go("/rams/new/ai")}>
              <span className="tile pink">
                <Sparkles />
              </span>
              <h3>Custom activity</h3>
              <p>Draft all five sections from a project brief.</p>
              <span className="link">
                Generate with AI <ArrowRight />
              </span>
            </button>
          </div>
        )}
      </Card>
    </>
  );
}
