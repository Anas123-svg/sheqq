"use client";
import { useState } from "react";
import { Plus, CheckCircle, ArrowRight, PenLine } from "lucide-react";
import { modules, questions } from "@/lib/checklists";
import { getSite, day, fmt, Notice, useStore, overdue, inScope, update, nextId } from "@/lib/store";
import {
  Card,
  CSV,
  PDF,
  PageHead,
  Field,
  SiteField,
  ImageInput,
  Tabs,
  Data,
  Empty,
  Grid,
  Badge,
  go,
  toast,
  SearchBox,
} from "./ui";
const groups = ["All", "Open actions", "On track", "Overdue", "In review", "Closed"];
const routes = ["", "open", "on-track", "overdue", "review", "closed"];
export default function Notices({ id = "", mode }: { id?: string; mode?: string }) {
  const db = useStore(),
    saved = db.notices.find((n) => n.id === id),
    source = db.checks.find((c) => c.id === (saved?.linked || mode));
  const [q, search] = useState(""),
    [tab, setTab] = useState(groups[routes.indexOf(id)] || "All");
  const [type, choose] = useState("All types");
  const [n, set] = useState<Notice>(() => {
    const s = getSite(source?.site || db.scope) || db.sites.find((s) => !s.archived);
    const i = source?.answers.findIndex((a) => a.mark === 0 || a.mark === 5) ?? -1;
    return (
      saved || {
        id: nextId("NC", db.notices),
        title: source && i >= 0 ? questions(source.kind)[i] : "",
        site: s?.id || "",
        type: "Improvement",
        assigned: s?.lead || "",
        trade: "",
        contractor: "Internal",
        date: day(),
        due: day(7),
        issue: source?.answers[i]?.note || "",
        action: "",
        status: "Open",
        photo: source?.answers[i]?.photo || "",
        evidence: "",
        resolution: "",
        sign: "",
        closed: "",
        linked: source?.id || "",
        by: db.profile.name,
      }
    );
  });
  const path = "/notices",
    link = path + "/" + n.id;
  const filtered = db.notices.filter(
    (x) =>
      inScope(db, x.site) &&
      [
        true,
        x.status !== "Closed",
        x.status !== "Closed" && !overdue(x),
        overdue(x),
        x.status === "In review",
        x.status === "Closed",
      ][groups.indexOf(tab)] &&
      (type === "All types" || x.type === type) &&
      [x.title, x.id, x.assigned, x.status, getSite(x.site).name]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  if (routes.includes(id))
    return (
      <>
        <PageHead title="Non-compliance" info="Manage notices, corrective actions and verification.">
          <CSV
            name="Notices"
            rows={[
              ["Ref", "Issue", "Site", "Type", "Assigned to", "Status", "Due date"],
              ...filtered.map((n) => [
                n.id,
                n.title,
                getSite(n.site).name,
                n.type,
                n.assigned,
                n.status,
                n.due,
              ]),
            ]}
          />
          <button className="btn primary" onClick={() => go("/notices/new")}>
            <Plus />
            Raise notice
          </button>
        </PageHead>
        <Tabs value={tab} set={setTab} items={groups} />
        <Card>
          <div className="toolbar">
            <SearchBox value={q} onChange={search} placeholder="Search notices…" />
            <select aria-label="Notice type" value={type} onChange={(e) => choose(e.target.value)}>
              {["All types", "Improvement", "Prohibition"].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </div>
          <Grid
            rows={filtered}
            open={(n) => go(path + "/" + n.id)}
            cols={[
              {
                name: "Notice",
                value: (n) => n.title,
                render: (n) => (
                  <>
                    <b>{n.title}</b>
                    <small>
                      {n.id} · {n.type}
                    </small>
                  </>
                ),
              },
              { name: "Site", value: (n) => getSite(n.site).name },
              { name: "Assigned to", value: (n) => n.assigned },
              {
                name: "Due date",
                value: (n) => n.due,
                render: (n) => (
                  <span className={overdue(n) ? "late" : ""}>
                    {fmt(n.due)}
                    {overdue(n) && <small className="late">Overdue</small>}
                  </span>
                ),
              },
              { name: "Status", value: (n) => n.status, render: (n) => <Badge>{n.status}</Badge> },
            ]}
          />
        </Card>
      </>
    );
  if (!saved && id !== "new") return <Empty />;
  if (!n.site) return <Empty text="Create or restore a site first" />;
  const site = getSite(n.site);
  const field = (key: keyof Notice, label: string, multi = false, required = true) => {
    const props = {
      value: n[key],
      required,
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        set({ ...n, [key]: e.target.value }),
    };
    return (
      <Field label={label} full={multi}>
        {multi ? (
          <textarea {...props} />
        ) : (
          <input
            type={key === "due" ? "date" : "text"}
            min={key === "due" ? n.date : undefined}
            {...props}
          />
        )}
      </Field>
    );
  };
  function save(status: Notice["status"], msg: string) {
    const updated = {
      ...n,
      status,
      closed: status === "Closed" ? day() : "",
      sign: status === "Closed" ? n.sign : "",
    };
    db.patch(
      { notices: update(db.notices, updated), scope: db.scope && n.site !== db.scope ? "" : db.scope },
      { site: n.site, text: msg + " · " + n.id, path: link },
    );
    set(updated);
    go(link);
    toast(msg);
  }
  if (id === "new" || mode === "edit")
    return (
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          save(n.status, saved ? "Notice updated" : "Notice raised");
        }}
      >
        <PageHead
          title={saved ? "Edit notice" : "Raise notice"}
          info={n.id + " · " + db.profile.name}
          back={saved ? link : path}
        />
        <Card className="padded" title="Notice details">
          <div className="formgrid">
            <SiteField
              value={n.site}
              disabled={!!source}
              onChange={(site) => set({ ...n, site, assigned: getSite(site).lead })}
            />
            <Field label="Notice type">
              <select
                value={n.type}
                onChange={(e) => set({ ...n, type: e.target.value as Notice["type"] })}
              >
                <option>Improvement</option>
                <option>Prohibition</option>
              </select>
            </Field>
            {field("title", "Title")}
            {field("trade", "Trade (optional)", false, false)}
            {field("assigned", "Assigned to")}
            {field("contractor", "Subcontractor or internal team")}
            {field("due", "Action due date")}
            {source && (
              <Field label="Linked record">
                <input readOnly value={source.id} />
              </Field>
            )}
          </div>
        </Card>
        <Card className="padded" title="Finding & corrective action">
          <div className="formgrid">
            {field("issue", "Defective work or unsafe practice", true)}
            {field("action", "Proposed corrective action", true)}
            <ImageInput value={n.photo} set={(photo) => set({ ...n, photo })} />
          </div>
        </Card>
        <div className="formfoot">
          <button className="btn primary">
            {saved ? "Save changes" : "Issue notice"}
            <ArrowRight />
          </button>
        </div>
      </form>
    );
  const rows: [string, string][] = [
    ["Site", site.name],
    ["Project number", site.ref],
    ["Assigned to", n.assigned],
    ["Issued by", n.by],
    ["Due date", fmt(n.due)],
    ["Notice type", n.type],
    ["Trade", n.trade],
    ["Contractor", n.contractor],
  ];
  const closed = n.status === "Closed",
    review = n.status === "In review";
  return (
    <>
      <PageHead title={n.title} info={n.id + " · Issued " + fmt(n.date)} back={path}>
        <PDF
          title={n.id + " " + n.title}
          rows={[
            ...rows,
            ["Status", n.status],
            ["Finding", n.issue],
            ["Proposed action", n.action],
            ["Follow-up", n.resolution],
            ["Verified by", n.sign],
            ["Closed", fmt(n.closed)],
          ]}
          images={[n.photo, n.evidence]}
        />
        {!closed && (
          <button className="btn" onClick={() => go(link + "/edit")}>
            <PenLine />
            Edit notice
          </button>
        )}
      </PageHead>
      <Card
        className="padded"
        title="Notice details"
        extra={
          <div className="actions">
            {overdue(n) && <Badge>Overdue</Badge>}
            <Badge>{n.status}</Badge>
          </div>
        }
      >
        <Data rows={rows} />
        {source && (
          <button className="link mt-4" onClick={() => go("/" + source.kind + "/" + source.id)}>
            View {modules[source.kind].name} · {source.id} <ArrowRight />
          </button>
        )}
      </Card>
      <Card className="padded" title="Finding">
        <p>{n.issue}</p>
        {n.photo && <img className="evidenceImg" src={n.photo} alt="Finding" />}
        <h3 className="mt-5">Corrective action</h3>
        <p>{n.action}</p>
      </Card>
      <Card className="padded" title="Resolution & verification">
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            if ((review && !n.sign.trim()) || (!review && !n.resolution.trim())) {
              toast("Complete the required fields.");
              return;
            }
            save(review ? "Closed" : "In review", review ? "Notice closed" : "Submitted for review");
          }}
        >
          {review || closed ? (
            <>
              <p>{n.resolution}</p>
              {n.evidence && <img className="evidenceImg" src={n.evidence} alt="Resolution" />}
              {review ? (
                field("sign", "Verifier · type your full name")
              ) : (
                <b>
                  Verified by {n.sign} · {fmt(n.closed)}
                </b>
              )}
            </>
          ) : (
            <>
              {field("resolution", "Corrective work completed", true)}
              <ImageInput
                label="Add evidence photo"
                value={n.evidence}
                set={(evidence) => set({ ...n, evidence })}
              />
            </>
          )}
          <div className="actions">
            {closed ? (
              <button type="button" className="btn" onClick={() => save("Open", "Notice reopened")}>
                Reopen notice
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="btn"
                  onClick={() => save("In progress", review ? "Returned for action" : "Progress saved")}
                >
                  {review ? "Return for action" : n.status === "Open" ? "Start action" : "Save progress"}
                </button>
                <button className="btn primary">
                  <CheckCircle />
                  {review ? "Verify & close" : "Submit for review"}
                </button>
              </>
            )}
          </div>
        </form>
      </Card>
    </>
  );
}
