"use client";
import VisitRegister from "./inspections";
import VisitDetail from "./inspection-detail";
import VisitEditor from "./inspection-editor";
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
import {
  useStore,
  Check,
  day,
  fmt,
  getSite,
  nextId,
  update,
  inScope,
  pct,
  within,
} from "@/lib/store";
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
const label = (m?: number) =>
  m === undefined
    ? "Unanswered"
    : m === -1
      ? "N/A"
      : m === 10
        ? "Yes"
        : m === 5
          ? "No · Amber"
          : "No · Red";
type CheckProps = { kind: Kind; id?: string; mode?: string; siteId?: string };
export default function Checks(props: CheckProps) {
  if (props.kind !== "setup") {
    const special = props.kind === "inspections" ? "schedule" : "findings";
    if (!props.id || [special, "period", "drafts", "completed"].includes(props.id)) {
      return <VisitRegister kind={props.kind} id={props.id} />;
    }
    if (props.id !== "new" && props.mode !== "edit") {
      return <VisitDetail kind={props.kind} id={props.id} siteId={props.siteId} />;
    }
  }
  return <Checklist {...props} />;
}
function Checklist({ kind, id, mode, siteId }: CheckProps) {
  const db = useStore(),
    meta = modules[kind],
    base = siteId ? "/sites/" + siteId : "",
    path = base + "/" + kind;
  const [q, setQ] = useState(""),
    [tab, setTab] = useState(id === "period" ? "Completed" : "All"),
    [date, setDate] = useState(id === "period" ? db.period : 0);
  const visit =
    kind === "inspections"
      ? db.visits.find((v) => v.id === mode && (!siteId || v.site === siteId))
      : undefined;
  const existing = db.checks.find((c) => c.id === id && c.kind === kind);
  const [c, set] = useState<Check>(() => {
    const site = getSite(siteId || visit?.site || db.scope) || db.sites.find((s) => !s.archived);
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
    [notes, toggle] = useState<Record<number, boolean>>({});
  const form = (key: keyof Check, name: string, multi = false, required = false) => {
    const props = {
      value: String(c[key]),
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        set({ ...c, [key]: e.target.value }),
      required,
    };
    return (
      <Field label={name} full={multi || key === "present"}>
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
  if (!id || id === "period")
    return (
      <>
        <PageHead title={meta.title} info={"Health & Safety  /  " + selected.length + " records"}>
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
          <button className="btn primary" onClick={() => go(path + "/new")}>
            <Plus />
            New {name}
          </button>
        </PageHead>
        <Card>
          <div className="toolbar">
            <Tabs items={["All", "Drafts", "Completed"]} value={tab} set={setTab} />
            <SearchBox value={q} onChange={setQ} placeholder="Search records…" />
            <select aria-label="Period" value={date} onChange={(e) => setDate(+e.target.value)}>
              <option value="0">All dates</option>
              {[7, 30, 90, 365].map((d) => (
                <option value={d} key={d}>
                  Last {d} days
                </option>
              ))}
            </select>
          </div>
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
              {
                name: "Date",
                value: (r) => r.date,
                render: (r) => fmt(r.date),
              },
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
        </Card>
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
    linked = db.notices.filter((n) => n.linked === c.id);
  if (kind !== "setup") {
    return (
      <VisitEditor
        initial={c}
        isNew={!existing}
        locked={!!siteId || !!linked.length || !!c.visit}
        back={existing ? path + "/" + existing.id : visit ? path + "/schedule" : path}
        onSave={persist}
      />
    );
  }
  const signRows: [string, string][] = [
    ["Comments", c.notes],
    ["Advisory", c.advice],
    ["SHEQ representative", c.sign],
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
    warn("");
    if (patch.mark === 0 || patch.mark === 5) toggle((prev) => ({ ...prev, [i]: true }));
    set((current) => ({
      ...current,
      answers: current.answers.map((a, n) => (n === i ? { ...a, ...patch } : a)),
    }));
  }
  function save(draft: boolean) {
    if (!draft && count !== items.length) {
      warn("Complete the remaining " + (items.length - count) + " checks before signing off.");
      return;
    }
    if (!draft && !c.sign.trim()) {
      warn("Add the required sign-offs.");
      return;
    }
    if (!c.date || c.date > day() || !c.by.trim() || !c.lead.trim()) {
      warn("Provide a valid visit date, inspector and person in control.");
      return;
    }
    persist({ ...c, draft });
  }
  function persist(row: Check) {
    const { draft } = row;
    const action = draft ? "draft saved" : existing && !existing.draft ? "updated" : "completed";
    db.patch(
      {
        checks: update(db.checks, row),
        visits: !draft && row.visit ? db.visits.filter((v) => v.id !== row.visit) : db.visits,
        scope: !siteId && db.scope && db.scope !== row.site ? "" : db.scope,
      },
      {
        text: meta.name + " " + action + " · " + row.id,
        site: row.site,
        path: path + "/" + row.id,
      },
    );
    go(path + "/" + row.id);
    toast(draft ? "Draft saved" : meta.name + " " + action);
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
                  label(c.answers[i].mark) + "  " + (c.answers[i].note || ""),
                ]),
                ...signRows,
                ...linked.map((n) => [n.id, n.title]),
              ]}
              images={[c.photo, ...c.answers.map((a) => a.photo || "")]}
            />
            <button
              type="button"
              className="btn primary"
              onClick={() => go(path + "/" + id + "/edit")}
            >
              <PenLine />
              {c.draft ? "Resume draft" : "Edit record"}
            </button>
          </>
        )}
      </PageHead>
      <div className="stack">
        <div className="stack checklistbody">
          <Card className="padded" title="Visit details">
            {edit ? (
              <div className="formgrid">
                <SiteField
                  value={c.site}
                  disabled={!!siteId || !!linked.length || !!c.visit}
                  onChange={(v) =>
                    set({
                      ...c,
                      site: v,
                      lead: getSite(v).lead,
                      present: getSite(v).lead,
                    })
                  }
                />
                {form("date", "Visit date", false, true)}
                {form("by", "Completed by", false, true)}
                {form("lead", "Person in control", false, true)}
                {form("present", "In attendance")}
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
                <span
                  style={{
                    width: (count / items.length) * 100 + "%",
                    background: "var(--chart)",
                  }}
                />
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
              <details id={"section-" + idx} key={title} className="card fold" open={idx === 0}>
                <summary>
                  <span>
                    {idx + 1 + ". "}
                    {title}
                  </span>
                  <span>{section.filter((a) => a.mark != null).length + " / " + list.length}</span>
                  <ChevronDown />
                </summary>
                {list.map((text, j) => {
                  const i = start + j,
                    a = c.answers[i],
                    visible =
                      notes[i] ?? Boolean(a.mark === 0 || a.mark === 5 || a.note || a.photo);
                  return (
                    <div key={text} id={"answer-" + i} className="question">
                      <div className="between">
                        <span>{text}</span>
                        {edit ? (
                          <div className="actions">
                            <div className="choices" role="group" aria-label={text}>
                              {[10, 0, -1].map((m) => (
                                <button
                                  key={m}
                                  type="button"
                                  aria-pressed={a.mark === m}
                                  className={
                                    m === 10
                                      ? "green"
                                      : m === 5
                                        ? "amber"
                                        : m === 0
                                          ? "red"
                                          : "muted"
                                  }
                                  onClick={() => change(i, { mark: m as Mark })}
                                >
                                  {m === 0 ? "No" : label(m)}
                                </button>
                              ))}
                            </div>
                            <button
                              type="button"
                              className="icon"
                              aria-label={"Evidence for " + text}
                              title={visible ? "Hide evidence" : "Show evidence"}
                              aria-expanded={visible}
                              onClick={() => toggle({ ...notes, [i]: !visible })}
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
                            {label(a.mark)}
                          </Badge>
                        )}
                      </div>
                      {edit && visible ? (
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
                            {a.note && <p>{a.note}</p>}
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
          <div id="signoff">
            <Card className="padded" title="Notes & sign-off">
              {edit ? (
                <div className="formgrid">
                  {form("notes", "General comments", true)}
                  {form("advice", "Advisory", true)}
                  <div className="full">
                    <ImageInput
                      value={c.photo}
                      set={(photo) => set((current) => ({ ...current, photo }))}
                    />
                  </div>
                  {form("sign", "SHEQ representative · type full name", false, true)}
                </div>
              ) : (
                <>
                  <Data rows={signRows} />
                  {c.photo && <img className="evidenceImg" src={c.photo} alt="Visit evidence" />}
                </>
              )}
            </Card>
          </div>
          {!edit && (
            <Card
              title="Linked non-compliance notices"
              extra={
                !c.draft &&
                !site.archived && (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => go(base + "/notices/new/" + c.id)}
                  >
                    <TriangleAlert />
                    Raise notice
                  </button>
                )
              }
            >
              {linked.map((n) => (
                <button
                  type="button"
                  className="needrow"
                  key={n.id}
                  onClick={() => go(base + "/notices/" + n.id)}
                >
                  {n.id} · {n.title}
                  <Badge>{n.status}</Badge>
                </button>
              ))}
              {!linked.length && <p className="pad">No linked notices.</p>}
            </Card>
          )}
        </div>
      </div>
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
