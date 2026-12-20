"use client";
import Schedule from "./schedule";
import { useState } from "react";
import {
  Plus,
  Save,
  CheckCircle2,
  ChevronDown,
  MessageSquarePlus,
  TriangleAlert,
  PenLine,
} from "lucide-react";
import { Kind, Mark, Answer, modules, questions, result } from "@/lib/checklists";
import { useStore, Check, day, fmt, getSite, nextId, update, inScope, pct, within } from "@/lib/store";
import {
  PageHead,
  Card,
  Grid,
  SearchBox,
  Tabs,
  Badge,
  SiteName,
  Field,
  SiteField,
  ImageInput,
  Data,
  PDF,
  Empty,
  go,
  toast,
  CSV,
} from "./ui";
const label = (k: Kind, m?: number) =>
  m === undefined
    ? "Unanswered"
    : m === -1
      ? "N/A"
      : k === "inspections"
        ? String(m)
        : m === 10
          ? "Yes"
          : m === 5
            ? "No · Amber"
            : "No · Red";
export default function Checks({ kind, id, mode }: { kind: Kind; id?: string; mode?: string }) {
  const db = useStore(),
    meta = modules[kind],
    path = "/" + kind;
  const [q, setQ] = useState(""),
    [tab, setTab] = useState(id === "schedule" ? "Scheduled" : id === "period" ? "Completed" : "All"),
    [date, setDate] = useState(id === "period" ? db.period : 0);
  const visit = db.visits.find((v) => v.id === mode);
  const existing = db.checks.find((c) => c.id === id && c.kind === kind);
  const [c, set] = useState<Check>(() => {
    const site = getSite(visit?.site || db.scope) || db.sites.find((s) => !s.archived);
    return (
      existing || {
        id: nextId(meta.prefix, db.checks),
        site: site?.id || "",
        kind,
        visit: visit?.id,
        date: day(),
        by: visit?.by || db.profile.name,
        present: site?.lead || "",
        lead: site?.lead || "",
        answers: questions(kind).map(() => ({})),
        notes: "",
        advice: "",
        photo: "",
        sign: "",
        manager: "",
        draft: true,
      }
    );
  });
  const [warning, warn] = useState(""),
    [notes, toggle] = useState<number[]>([]);
  const form = (key: keyof Check, name: string, multi = false, required = false) => {
    const props = {
      value: String(c[key]),
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        set({ ...c, [key]: e.target.value }),
      required,
    };
    return (
      <Field label={name} full={multi}>
        {multi ? (
          <textarea {...props} />
        ) : (
          <input
            type={key === "date" ? "date" : "text"}
            max={key === "date" ? day() : undefined}
            {...props}
          />
        )}
      </Field>
    );
  };
  const selected = db.checks.filter(
    (r) =>
      r.kind === kind &&
      inScope(db, r.site) &&
      (!date || within(r.date, date)) &&
      (tab === "All" || r.draft === (tab === "Drafts")) &&
      [r.id, getSite(r.site).name, r.by, r.lead, getSite(r.site).ref]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  const name = meta.name.toLowerCase();
  if (!id || id === "period" || id === "schedule")
    return (
      <>
        <PageHead
          title={meta.title}
          info={
            tab === "Scheduled"
              ? "Manage site visits."
              : "Health & Safety  /  " + selected.length + " records"
          }
        >
          {tab !== "Scheduled" && (
            <CSV
              name={kind}
              rows={[
                ["Reference", "Site", "Date", "Completed by", "Score", "Status"],
                ...selected.map((r) => [
                  r.id,
                  getSite(r.site).name,
                  r.date,
                  r.by,
                  pct(result(r.answers)),
                  r.draft ? "Draft" : "Completed",
                ]),
              ]}
            />
          )}
          <button className="btn primary" onClick={() => go(path + "/new")}>
            <Plus />
            New {name}
          </button>
        </PageHead>
        <Card>
          <div className="toolbar">
            <Tabs
              items={["All", "Drafts", "Completed", ...(kind === "inspections" ? ["Scheduled"] : [])]}
              value={tab}
              set={setTab}
            />
            {tab !== "Scheduled" && (
              <>
                <SearchBox value={q} onChange={setQ} placeholder="Search records…" />
                <select aria-label="Period" value={date} onChange={(e) => setDate(+e.target.value)}>
                  <option value="0">All dates</option>
                  {[7, 30, 90, 365].map((d) => (
                    <option value={d} key={d}>
                      Last {d} days
                    </option>
                  ))}
                </select>
              </>
            )}
          </div>
          {tab !== "Scheduled" && (
            <Grid
              rows={selected}
              open={(r) => go(path + "/" + r.id)}
              cols={[
                { name: "Reference", value: (r) => r.id },
                {
                  name: "Site",
                  value: (r) => getSite(r.site).name,
                  render: (r) => <SiteName site={getSite(r.site)} />,
                },
                { name: "Date", value: (r) => r.date, render: (r) => fmt(r.date) },
                { name: "Completed by", value: (r) => r.by },
                {
                  name: "Status",
                  value: (r) => (r.draft ? "Draft" : "Completed"),
                  render: (r) => <Badge>{r.draft ? "Draft" : "Completed"}</Badge>,
                },
                {
                  name: "Score",
                  value: (r) => result(r.answers) ?? -1,
                  render: (r) => pct(result(r.answers)),
                },
                {
                  name: "Findings",
                  value: (r) => r.answers.filter((a) => a.mark === 0 || a.mark === 5).length,
                },
              ]}
            />
          )}
        </Card>
        {tab === "Scheduled" && <Schedule />}
      </>
    );
  if (!existing && id !== "new") return <Empty />;
  if (!c.site)
    return (
      <Empty text="Add or restore a site to begin">
        <button className="btn" onClick={() => go("/sites")}>
          Sites
        </button>
      </Empty>
    );
  const edit = id === "new" || mode === "edit",
    site = getSite(c.site),
    score = pct(result(c.answers)),
    count = c.answers.filter((a) => a.mark != null).length;
  const items = questions(kind),
    isFull = kind === "inspections",
    linked = db.notices.filter((n) => n.linked === c.id);
  const signRows: [string, string][] = [
    ["Comments", c.notes],
    ["Advisory", c.advice],
    ["SHEQ representative", c.sign],
    ...(kind === "setup" ? [] : [["Site management", c.manager] as [string, string]]),
  ];
  const info: [string, string][] = [
    ["Project", site.name + " · " + site.ref],
    ["Date", fmt(c.date)],
    ["Completed by", c.by],
    ["In attendance", c.present],
    ["Person in control", c.lead],
    ["Score", score],
  ];
  function change(i: number, patch: Partial<Answer>) {
    set({ ...c, answers: c.answers.map((a, n) => (n === i ? { ...a, ...patch } : a)) });
  }
  function save(draft: boolean) {
    if (!draft && count !== items.length) {
      warn("Complete the remaining " + (items.length - count) + " checks before signing off.");
      return;
    }
    if (!draft && (!c.sign.trim() || (kind !== "setup" && !c.manager.trim()))) {
      warn("Add the required sign-offs.");
      return;
    }
    if (!c.date || c.date > day() || !c.by.trim() || !c.lead.trim()) {
      warn("Provide a valid visit date, inspector and person in control.");
      return;
    }
    const row = { ...c, draft };
    db.patch(
      {
        checks: update(db.checks, row),
        visits: !draft && c.visit ? db.visits.filter((v) => v.id !== c.visit) : db.visits,
        scope: db.scope && db.scope !== row.site ? "" : db.scope,
      },
      {
        text: meta.name + (draft ? " draft saved" : " completed") + " · " + row.id,
        site: c.site,
        path: path + "/" + row.id,
      },
    );
    go(path + "/" + row.id);
    toast(draft ? "Draft saved" : meta.name + " completed");
  }
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        save(false);
      }}
    >
      <PageHead
        title={id === "new" ? "New " + name : meta.name + " · " + c.id}
        info={site.name + "  /  " + (edit ? "Work in progress" : c.draft ? "Draft" : "Completed")}
        back={path}
      >
        {!edit && (
          <>
            <PDF
              title={meta.name + " " + c.id + (c.draft ? " - Draft" : "")}
              rows={[
                ...info,
                ...items.map((q, i) => [
                  q,
                  label(kind, c.answers[i].mark) + "  " + (c.answers[i].note || ""),
                ]),
                ...signRows,
                ...linked.map((n) => [n.id, n.title]),
              ]}
              images={[c.photo, ...c.answers.map((a) => a.photo || "")]}
            />
            <button type="button" className="btn primary" onClick={() => go(path + "/" + id + "/edit")}>
              <PenLine />
              {c.draft ? "Resume draft" : "Edit record"}
            </button>
          </>
        )}
      </PageHead>
      <Card className="padded" title="Visit details">
        {edit ? (
          <div className="formgrid">
            <SiteField
              value={c.site}
              disabled={!!linked.length || !!c.visit}
              onChange={(v) => set({ ...c, site: v, lead: getSite(v).lead, present: getSite(v).lead })}
            />
            {form("date", "Visit date", false, true)}
            {form("by", "Completed by", false, true)}
            {form("lead", "Person in control", false, true)}
            {form("present", "Inspection in the presence of")}
          </div>
        ) : (
          <Data rows={info} />
        )}
      </Card>
      <div className="checksummary card">
        <div>
          <b>
            {count} of {items.length} checks
          </b>
          <div className="track">
              <span style={{ width: (count / items.length) * 100 + "%", background: "var(--chart)" }} />
          </div>
        </div>
        <div className="actions">
          <Badge tone="red">{c.answers.filter((a) => a.mark === 0).length} red</Badge>
          <Badge tone="amber">{c.answers.filter((a) => a.mark === 5).length} amber</Badge>
          <b>{score}</b>
        </div>
      </div>
      {meta.sections.map(([title, list], idx) => {
        const start = meta.sections.slice(0, idx).reduce((v, s) => v + s[1].length, 0),
          section = c.answers.slice(start, start + list.length);
        return (
          <details key={title} className="card fold" open={idx === 0}>
            <summary>
              <span>
                {idx + 1}. {title}
              </span>
              <span>
                {section.filter((a) => a.mark != null).length} / {list.length}
              </span>
              <ChevronDown />
            </summary>
            {list.map((text, j) => {
              const i = start + j,
                a = c.answers[i];
              return (
                <div key={text} className="question">
                  <div className="between">
                    <span>{text}</span>
                    {edit ? (
                      <div className="actions">
                        <div className="choices">
                          {(isFull
                            ? [-1, 0, 5, 10]
                            : kind === "observations"
                              ? [10, 5, 0]
                              : [10, 0, -1]
                          ).map((m) => (
                            <button
                              key={m}
                              type="button"
                              aria-pressed={a.mark === m}
                              className={
                                m === 10 ? "green" : m === 5 ? "amber" : m === 0 ? "red" : "muted"
                              }
                              onClick={() => change(i, { mark: m as Mark })}
                            >
                              {kind === "setup" && m === 0 ? "No" : label(kind, m)}
                            </button>
                          ))}
                        </div>
                        <button
                          type="button"
                          className="icon"
                          aria-label={"Evidence for " + text}
                          onClick={() =>
                            toggle(notes.includes(i) ? notes.filter((n) => n !== i) : [...notes, i])
                          }
                        >
                          <MessageSquarePlus />
                        </button>
                      </div>
                    ) : (
                      <Badge
                        tone={
                          a.mark === 10
                            ? "green"
                            : a.mark === 5
                              ? "amber"
                              : a.mark === 0
                                ? "red"
                                : "muted"
                        }
                      >
                        {label(kind, a.mark)}
                      </Badge>
                    )}
                  </div>
                  {edit && (notes.includes(i) || a.mark === 0 || a.mark === 5 || a.note || a.photo) ? (
                    <div className="evidence">
                      <input
                        aria-label={text + " comment"}
                        placeholder="Finding or comment"
                        value={a.note || ""}
                        onChange={(e) => change(i, { note: e.target.value })}
                      />
                      <ImageInput value={a.photo || ""} set={(photo) => change(i, { photo })} />
                    </div>
                  ) : (
                    !edit && (
                      <>
                        <p>{a.note}</p>
                        {a.photo && <img className="evidenceImg" src={a.photo} alt={text} />}
                      </>
                    )
                  )}
                </div>
              );
            })}
          </details>
        );
      })}
      <Card className="padded" title="Notes & sign-off">
        {edit ? (
          <div className="formgrid">
            {form(
              "notes",
              kind === "observations" ? "Additional observations & comments" : "General comments",
              true,
            )}
            {form("advice", "Advisory", true)}
            <div className="full">
              <ImageInput value={c.photo} set={(photo) => set({ ...c, photo })} />
            </div>
            {form("sign", "SHEQ representative · type full name", false, true)}
            {kind !== "setup" && form("manager", "Site management · type full name", false, true)}
          </div>
        ) : (
          <>
            <Data rows={signRows} />
            {c.photo && <img className="evidenceImg" src={c.photo} alt="Visit evidence" />}
          </>
        )}
      </Card>
      {!edit && (
        <Card
          title="Linked non-compliance notices"
          extra={
            !c.draft && (
              <button type="button" className="btn" onClick={() => go("/notices/new/" + c.id)}>
                <TriangleAlert />
                Raise notice
              </button>
            )
          }
        >
          {linked.map((n) => (
            <button type="button" className="needrow" key={n.id} onClick={() => go("/notices/" + n.id)}>
              {n.id} · {n.title}
              <Badge>{n.status}</Badge>
            </button>
          ))}
          {!linked.length && <p className="pad">No linked notices.</p>}
        </Card>
      )}
      {edit && (
        <div className="formfoot">
          {warning && (
            <span role="alert" className="late">
              {warning}
            </span>
          )}
          <div className="actions">
            {(!existing || existing.draft) && (
              <button type="button" className="btn" onClick={() => save(true)}>
                <Save />
                Save draft
              </button>
            )}
            <button className="btn primary">
              <CheckCircle2 />
              {existing && !existing.draft ? "Save changes" : "Submit " + name}
            </button>
          </div>
        </div>
      )}
    </form>
  );
}
