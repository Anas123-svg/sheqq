"use client";
import { useState } from "react";
import {
  Files,
  Plus,
  Sparkles,
  ArrowRight,
  PenLine,
  Copy,
  Save,
  CheckCircle,
  History,
} from "lucide-react";
import {
  day,
  fmt,
  templates,
  draftText,
  getSite,
  update,
  nextId,
  inScope,
  useStore,
  Rams as Doc,
} from "@/lib/store";
import {
  Card,
  PageHead,
  Grid,
  Tabs,
  Field,
  SiteField,
  Data,
  PDF,
  Empty,
  SearchBox,
  go,
  toast,
  Badge,
} from "./ui";
const fields = [
  ["scope", "Scope of work"],
  ["risks", "Risk assessment · hazards & controls"],
  ["method", "Method statement · work sequence"],
  ["ppe", "PPE & equipment"],
  ["emergency", "Emergency arrangements"],
] as const;
export default function Rams({ id, mode }: { id?: string; mode?: string }) {
  const db = useStore(),
    existing = db.rams.find((d) => d.id === id);
  const [tab, setTab] = useState("Document library"),
    [q, search] = useState(""),
    [state, filter] = useState("");
  const [index, select] = useState(0),
    [generate, show] = useState(mode === "ai"),
    [generated, done] = useState(false),
    [description, describe] = useState(""),
    [warning, warn] = useState("");
  const [doc, set] = useState<Doc>(() => {
    const site = getSite(db.scope) || db.sites.find((s) => !s.archived);
    const source = mode === "copy" ? existing : undefined;
    if (existing && !source) return existing;
    const t = mode?.startsWith("template") ? Number(mode.slice(8)) : -1;
    return {
      title: "",
      site: site?.id || "",
      contractor: "",
      scope: "",
      risks: "",
      method: "",
      ppe: "",
      emergency: "",
      ...source,
      ...(source ? { title: source.title + " (copy)" } : {}),
      ...(templates[t] && site
        ? { title: templates[t][0], ...draftText(t, site, templates[t][0]) }
        : {}),
      id: nextId("RAM", db.rams),
      date: day(),
      status: "Draft",
      by: db.profile.name,
      sign: "",
      version: 1,
      history: [],
    };
  });
  const list = db.rams.filter(
    (r) =>
      inScope(db, r.site) &&
      (!state || r.status === state) &&
      [r.title, r.id, r.contractor, getSite(r.site).name]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  if (!id)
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
        <Tabs items={["Document library", "Templates"]} value={tab} set={setTab} />
        {tab === "Templates" ? (
          <div className="sitecards">
            {templates.map(([name, desc], t) => (
              <button
                className="sitecard card pad stack"
                key={name}
                onClick={() => go("/rams/new/template" + t)}
              >
                <span className="tile purple">
                  <Files />
                </span>
                <h2>{name}</h2>
                <p>{desc}</p>
                <span className="link">
                  Use template <ArrowRight />
                </span>
              </button>
            ))}
          </div>
        ) : (
          <Card>
            <div className="toolbar">
              <SearchBox value={q} onChange={search} placeholder="Search documents…" />
              <select
                aria-label="Document status"
                value={state}
                onChange={(e) => filter(e.target.value)}
              >
                <option value="">All statuses</option>
                <option>Draft</option>
                <option>In review</option>
                <option>Approved</option>
              </select>
            </div>
            <Grid
              rows={list}
              open={(d) => go("/rams/" + d.id)}
              cols={[
                {
                  name: "Document",
                  value: (d) => d.title,
                  render: (d) => (
                    <>
                      <b>{d.title}</b>
                      <small>
                        {d.id} · v{d.version}
                      </small>
                    </>
                  ),
                },
                { name: "Project", value: (d) => getSite(d.site).name },
                { name: "Author", value: (d) => d.by },
                { name: "Last updated", value: (d) => d.date, render: (d) => fmt(d.date) },
                { name: "Status", value: (d) => d.status, render: (d) => <Badge>{d.status}</Badge> },
              ]}
            />
          </Card>
        )}
      </>
    );
  if (!existing && id !== "new") return <Empty />;
  if (!doc.site) return <Empty text="Create or restore a site first" />;
  const path = "/rams/" + doc.id,
    site = getSite(doc.site);
  function save(status: Doc["status"]) {
    if (!doc.title.trim()) {
      warn("Enter a document title.");
      return;
    }
    if (status !== "Draft" && fields.some(([key]) => !doc[key].trim())) {
      warn("Complete each section before review.");
      return;
    }
    if (status === "Approved" && !doc.sign.trim()) {
      warn("Add the reviewer’s full name.");
      return;
    }
    const version = doc.version + (existing && mode === "edit" ? 1 : 0);
    const record: Doc = {
      ...doc,
      title: doc.title.trim(),
      status,
      version,
      sign: status === "Approved" ? doc.sign : "",
      date: day(),
      history: [
        fmt(day()) +
          " · v" +
          version +
          " · " +
          status +
          " · " +
          (status === "Approved" ? doc.sign : db.profile.name),
        ...doc.history,
      ],
    };
    db.patch(
      { rams: update(db.rams, record), scope: db.scope && db.scope !== doc.site ? "" : db.scope },
      { text: "RAMS " + status.toLowerCase() + " · " + doc.id, site: doc.site, path },
    );
    set(record);
    go(path);
    warn("");
    toast("RAMS saved · " + status);
  }
  const edit = id === "new" || mode === "copy" || mode === "edit";
  const rows: [string, string][] = [
    ["Reference", doc.id + " · v" + doc.version],
    ["Site", site.name],
    ["Author", doc.by],
    ["Contractor", doc.contractor],
    ["Status", doc.status],
    ["Reviewed by", doc.sign],
  ];
  return (
    <>
      <PageHead
        back={edit && existing ? "/rams/" + id : "/rams"}
        title={
          generate
            ? "AI RAMS generator"
            : edit
              ? generated
                ? "Review generated draft"
                : mode === "edit"
                  ? "Edit RAMS"
                  : "New RAMS"
              : doc.title
        }
        info={doc.id + " · " + site.name}
      >
        {!edit && (
          <>
            <PDF
              title={doc.title + " · " + doc.id}
              rows={[...rows, ...fields.map(([k, label]) => [label, doc[k]])]}
            />
            <button className="btn" onClick={() => go(path + "/copy")}>
              <Copy />
              Duplicate
            </button>
            <button className="btn primary" onClick={() => go(path + "/edit")}>
              <PenLine />
              {doc.status === "Approved" ? "New revision" : "Edit"}
            </button>
          </>
        )}
      </PageHead>
      <div className="alert">
        <Sparkles />
        Demo only. AI drafting uses local templates. All RAMS require competent review before any site
        use.
      </div>
      {edit ? (
        <>
          <Card title="Project & activity" className="padded">
            <div className="formgrid">
              <SiteField
                value={doc.site}
                disabled={generated}
                onChange={(site) => set({ ...doc, site })}
              />
              <Field label="Contractor">
                <input
                  value={doc.contractor}
                  onChange={(e) => set({ ...doc, contractor: e.target.value })}
                />
              </Field>
              {generate && (
                <Field label="Work category">
                  <select value={index} onChange={(e) => select(Number(e.target.value))}>
                    {templates.map((t, i) => (
                      <option key={t[0]} value={i}>
                        {t[0]}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
              <Field label={generate ? "Work activity" : "Document title"}>
                <input
                  value={doc.title}
                  placeholder={templates[index][0]}
                  onChange={(e) => set({ ...doc, title: e.target.value })}
                />
              </Field>
              {generate && (
                <Field full label="Work description">
                  <textarea
                    placeholder="Describe the area, tasks and site constraints"
                    value={description}
                    onChange={(e) => describe(e.target.value)}
                  />
                </Field>
              )}
            </div>
          </Card>
          {generate ? (
            <div className="formfoot">
              <button
                className="btn primary"
                onClick={() => {
                  const title = doc.title.trim() || templates[index][0];
                  const base = draftText(index, site, title);
                  set({ ...doc, ...base, title, scope: base.scope + " " + description });
                  show(false);
                  done(true);
                }}
              >
                <Sparkles />
                Generate draft
              </button>
            </div>
          ) : (
            <>
              <Card className="padded" title="Document sections">
                <div className="stack">
                  {fields.map(([key, label]) => (
                    <Field key={key} label={label}>
                      <textarea
                        rows={4}
                        value={doc[key]}
                        onChange={(e) => set({ ...doc, [key]: e.target.value })}
                      />
                    </Field>
                  ))}
                </div>
              </Card>
              <div className="formfoot">
                {warning && <span className="late">{warning}</span>}
                <div className="actions">
                  <button className="btn" onClick={() => save("Draft")}>
                    <Save />
                    Save draft
                  </button>
                  <button className="btn primary" onClick={() => save("In review")}>
                    Submit for review <ArrowRight />
                  </button>
                </div>
              </div>
            </>
          )}
        </>
      ) : (
        <>
          <Card className="padded" title="Document preview" extra={<Badge>{doc.status}</Badge>}>
            <Data rows={rows} />
            {fields.map(([k, label]) => (
              <section className="proseblock" key={k}>
                <h3>{label}</h3>
                <p>{doc[k] || "Pending"}</p>
              </section>
            ))}
          </Card>
          {doc.status !== "Approved" && (
            <Card title="Review" className="padded">
              <div className="stack">
                {doc.status === "In review" ? (
                  <>
                    <Field label="Reviewer · type full name">
                      <input value={doc.sign} onChange={(e) => set({ ...doc, sign: e.target.value })} />
                    </Field>
                    <div className="actions">
                      <button className="btn" onClick={() => save("Draft")}>
                        Return to draft
                      </button>
                      <button className="btn primary" onClick={() => save("Approved")}>
                        <CheckCircle />
                        Approve in demo
                      </button>
                    </div>
                  </>
                ) : (
                  <button className="btn primary" onClick={() => save("In review")}>
                    Submit for review
                  </button>
                )}
                {warning && <span className="late">{warning}</span>}
              </div>
            </Card>
          )}
          <Card title="Version history">
            {doc.history.map((h, i) => (
              <div className="needrow" key={i}>
                <History />
                {h}
              </div>
            ))}
          </Card>
        </>
      )}
    </>
  );
}
