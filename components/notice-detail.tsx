"use client";

import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  ChevronRight,
  CircleCheck,
  ClipboardCheck,
  FileSearch,
  History,
  Link2,
  PenLine,
  Play,
  RotateCcw,
  Save,
  Send,
  Undo2,
  UserRoundCheck,
} from "lucide-react";
import { type Notice, type Check as Source, type Site, fmt, useStore } from "@/lib/store";
import { modules } from "@/lib/checklists";
import {
  type NoticeAction,
  actionFeedback,
  changeNotice,
  noticeHistory,
  noticeReport,
  sourceName,
  stages,
} from "@/lib/notices";
import { Field, ImageInput, Modal, PDF, Photo, SiteArt, go } from "./ui";
import { SignaturePad, SignaturePreview } from "./signature-pad";
import { Deadline, NoticeStatus, NoticeType, useDiscardChanges } from "./notice-ui";

type Props = {
  record: Notice;
  site: Site;
  source?: Source;
  base: string;
  back: string;
  edit: string;
  save: (record: Notice) => void;
};

function Workflow({ status }: { status: Notice["status"] }) {
  const current = stages.indexOf(status);
  return (
    <ol className="nc-steps" aria-label="Notice progress">
      {stages.map((name, index) => {
        const done = index < current || status === "Closed";
        return (
          <li
            key={name}
            className={done ? "done" : ""}
            aria-current={current === index ? "step" : undefined}
          >
            <span>{done ? <Check aria-label="Complete" /> : index + 1}</span>
            {name}
          </li>
        );
      })}
    </ol>
  );
}

function Assignment({ record: n }: { record: Notice }) {
  return (
    <section className="card nc-block">
      <h2>
        <UserRoundCheck />
        Assignment
      </h2>
      <dl className="nc-data">
        <div>
          <dt>Assigned to</dt>
          <dd>{n.assigned}</dd>
        </div>
        <div>
          <dt>Team</dt>
          <dd>{n.contractor}</dd>
        </div>
        <div>
          <dt>Trade</dt>
          <dd>{n.trade || "—"}</dd>
        </div>
        <div>
          <dt>Issued by</dt>
          <dd>{n.by}</dd>
        </div>
        <div>
          <dt>Issue date</dt>
          <dd>{fmt(n.date)}</dd>
        </div>
      </dl>
    </section>
  );
}

function HistoryCard({ record }: { record: Notice }) {
  return (
    <section className="card nc-block">
      <h2>
        <History />
        Activity history
      </h2>
      <ol className="nc-history">
        {noticeHistory(record).map((event, i) => (
          <li key={i}>
            <b>{event.text}</b>
            <span>
              {event.actor} · {fmt(event.date)}
              {event.time && " at " + event.time}
            </span>
            {event.note && <p>{event.note}</p>}
          </li>
        ))}
      </ol>
    </section>
  );
}

export default function NoticeDetail({ record: n, site, base, source, back, edit, save }: Props) {
  const actor = useStore((db) => db.profile.name);
  const [work, setWork] = useState(n);
  const [pending, busy] = useState(false);
  const [error, warn] = useState("");
  const [decision, decide] = useState<"return" | "reopen">();
  const [reason, explain] = useState("");
  const review = n.status === "In review";
  const closed = n.status === "Closed";
  const open = n.status === "Open";
  const feedback = actionFeedback(n);
  const { leave, dialog } = useDiscardChanges(work !== n || pending);
  const navigate = (url: string) => leave(() => go(url));
  function update(patch: Partial<Notice>) {
    setWork((current) => ({ ...current, ...patch }));
    warn("");
  }
  function apply(action: NoticeAction) {
    if (pending) return;
    const result = changeNotice(work, action, actor, decision ? reason : undefined);
    if ("error" in result) {
      warn(result.error);
      document.getElementById(review ? "nc-verifier" : "nc-work")?.focus();
      return;
    }
    warn("");
    decide(undefined);
    explain("");
    setWork(result.record);
    save(result.record);
  }
  function cancel() {
    decide(undefined);
    explain("");
  }
  const confirm = decision === "return" ? "Return for action" : "Reopen notice";
  return (
    <div className="inspection-detail nc-detail">
      <div className="between review-top">
        <div className="site-crumb">
          <button onClick={() => navigate(back)}>
            <ArrowLeft />
            {base ? "Site notices" : "Non-compliance"}
          </button>
          <ChevronRight />
          <span>{n.id}</span>
        </div>
        <div className="actions">
          <PDF
            title={"Non-compliance notice " + n.id}
            label="Download PDF"
            {...noticeReport(n, site, source)}
          />
          {!closed && (
            <button className="btn primary" onClick={() => navigate(edit)}>
              <PenLine />
              Edit notice
            </button>
          )}
        </div>
      </div>
      <section className="card nc-hero">
        <div className="nc-heading">
          <div className="visit-title">
            <SiteArt site={site} />
            <div>
              <div className="actions">
                <NoticeType type={n.type} />
                <NoticeStatus status={n.status} />
              </div>
              <h1>{n.title}</h1>
              <div className="visit-project">
                <button className="link" onClick={() => navigate("/sites/" + site.id)}>
                  {site.name}
                </button>
                <span>
                  {site.city} · {site.ref}
                </span>
              </div>
            </div>
          </div>
          <div className="nc-calendar">
            <CalendarDays />
            <div>
              <small>Action due date</small>
              <Deadline n={n} />
            </div>
          </div>
        </div>
        <Workflow status={n.status} />
      </section>
      <div className="review-layout">
        <div className="nc-main">
          <section className="card nc-block">
            <h2>
              <FileSearch />
              Finding &amp; corrective action
            </h2>
            <div className="nc-copy">
              <h3>Defective work or unsafe practice</h3>
              <p>{n.issue}</p>
              {n.photo && <Photo src={n.photo} title="Finding" />}
            </div>
            <div className="nc-copy">
              <h3>Proposed corrective action</h3>
              <p>{n.action}</p>
            </div>
            {source ? (
              <button
                className="nc-source"
                onClick={() => navigate(base + "/" + source.kind + "/" + source.id)}
              >
                <Link2 />
                <span>
                  <small>
                    Linked {modules[source.kind].name.toLowerCase()} · {n.linked}
                  </small>
                  <b>
                    {n.sourceCheck
                      ? sourceName(source, n.sourceCheck)
                      : site.name + " · " + fmt(source.date)}
                  </b>
                </span>
                <ArrowRight />
              </button>
            ) : (
              n.linked && <p>Linked record {n.linked} unavailable</p>
            )}
          </section>
          <section className="card nc-block nc-work">
            <h2>
              <ClipboardCheck />
              Resolution &amp; verification
            </h2>
            {review || closed ? (
              <>
                <div className="nc-copy">
                  <h3>Corrective work completed</h3>
                  <p>{n.resolution || "No work recorded"}</p>
                  {n.evidence && <Photo src={n.evidence} title="Corrective work" />}
                </div>
                {closed ? (
                  <div className="nc-verified">
                    <CircleCheck />
                    <div>
                      <b>Verified by {n.sign}</b>
                      <small>Closed on {fmt(n.closed)}</small>
                    </div>
                    {!!n.signInk?.length && (
                      <SignaturePreview role="Verifier" strokes={n.signInk} />
                    )}
                  </div>
                ) : (
                  <div className="nc-verify">
                    <Field label="Verifier’s full name">
                      <input
                        value={work.sign}
                        id="nc-verifier"
                        placeholder="Enter full name"
                        aria-required
                        aria-invalid={!!error}
                        onChange={(e) => update({ sign: e.target.value })}
                      />
                    </Field>
                    <div>
                      <span>Signature (optional)</span>
                      <SignaturePad
                        role="Verifier"
                        value={work.signInk || []}
                        onChange={(signInk) => update({ signInk })}
                      />
                    </div>
                  </div>
                )}
              </>
            ) : (
              <>
                {feedback?.note && (
                  <div className="nc-feedback">
                    <b>
                      {feedback.text} · {feedback.actor}
                    </b>
                    <p>{feedback.note}</p>
                  </div>
                )}
                <Field label="Corrective work completed">
                  <textarea
                    id="nc-work"
                    rows={4}
                    placeholder="Describe the work completed and any outstanding actions"
                    value={work.resolution}
                    aria-invalid={!!error}
                    onChange={(e) => update({ resolution: e.target.value })}
                  />
                </Field>
                <ImageInput
                  value={work.evidence}
                  set={(evidence) => update({ evidence })}
                  label="Add evidence photo"
                  onBusy={busy}
                />
              </>
            )}
            {error && <p role="alert">{error}</p>}
            <div className="actions nc-controls">
              {closed ? (
                <button className="btn" onClick={() => decide("reopen")}>
                  <RotateCcw />
                  Reopen notice
                </button>
              ) : review ? (
                <>
                  <button className="btn" onClick={() => decide("return")}>
                    <Undo2 />
                    Return for action
                  </button>
                  <button className="btn primary" onClick={() => apply("close")}>
                    <CircleCheck />
                    Verify &amp; close
                  </button>
                </>
              ) : (
                <>
                  <button
                    className="btn"
                    disabled={pending || (!open && work === n)}
                    onClick={() => apply(open ? "start" : "progress")}
                  >
                    {open ? (
                      <>
                        <Play />
                        Start action
                      </>
                    ) : (
                      <>
                        <Save />
                        Save progress
                      </>
                    )}
                  </button>
                  <button
                    className="btn primary"
                    disabled={pending}
                    onClick={() => apply("submit")}
                  >
                    <Send />
                    Submit for review
                  </button>
                </>
              )}
            </div>
          </section>
        </div>
        <aside>
          <Assignment record={n} />
          <HistoryCard record={n} />
        </aside>
      </div>
      {dialog}
      {decision && (
        <Modal title={confirm + "?"} onClose={cancel}>
          <div className="stack">
            <p>
              {decision === "return"
                ? "This sends the notice back to " + n.assigned + " as In progress."
                : "This clears the current verification and returns the notice to Open. The recorded work, evidence and history will be kept."}
            </p>
            <Field
              label={
                decision === "return"
                  ? "Feedback for the assignee (optional)"
                  : "Reason for reopening (optional)"
              }
            >
              <textarea rows={3} value={reason} onChange={(e) => explain(e.target.value)} />
            </Field>
            <div className="actions justify-end">
              <button className="btn" onClick={cancel}>
                Cancel
              </button>
              <button className="btn primary" onClick={() => apply(decision)}>
                {confirm}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
