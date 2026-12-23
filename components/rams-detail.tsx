"use client";
import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle,
  CircleCheck,
  CircleDashed,
  Copy,
  FileClock,
  History,
  PenLine,
  RotateCcw,
  Send,
} from "lucide-react";
import { type Rams, type Site, useStore, getSite, fmt } from "@/lib/store";
import { type Signature } from "@/lib/signatures";
import { missing, sections, recordChange, type Version } from "@/lib/rams";
import { Card, Field, Modal, go, toast } from "./ui";
import { SignaturePad } from "./signature-pad";
import { DemoNote, DocumentBody, jump, RamsPdf } from "./rams-ui";

type Props = { doc: Rams; site: Site; base: string; save: (doc: Rams) => void };
export default function RamsDetail({ doc, site, base, save }: Props) {
  const actor = useStore((s) => s.profile.name);
  const [version, view] = useState<Version>();
  const [review, setReview] = useState<"Approved" | "Draft">();
  const [name, setName] = useState("");
  const [ink, sign] = useState<Signature>([]);
  const [note, setNote] = useState("");
  const [error, warn] = useState("");
  const path = base + "/" + doc.id;
  const gaps = missing(doc);
  const approved = doc.status === "Approved";
  function open(status?: "Approved" | "Draft") {
    setReview(status);
    setName("");
    setNote("");
    sign([]);
    warn("");
  }
  function change(status: Rams["status"]) {
    try {
      const record = recordChange(doc, status, actor, { name, ink, note });
      open();
      save(record);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unable to save.";
      if (review) warn(message);
      else toast(message);
    }
  }
  return (
    <div className="rm-page">
      <div className="rm-head between">
        <button className="link" onClick={() => go(base)}>
          <ArrowLeft />
          Back to RAMS
        </button>
        <h1 className="sr-only">{doc.title}</h1>
        <div className="actions">
          <RamsPdf doc={doc} site={site} />
          {!site.archived && (
            <>
              <button className="btn" onClick={() => go(path + "/copy")}>
                <Copy />
                Duplicate
              </button>
              <button className="btn primary" onClick={() => go(path + "/edit")}>
                <PenLine />
                {approved ? "New revision" : "Edit RAMS"}
              </button>
            </>
          )}
        </div>
      </div>
      <div className="rm-layout">
        <DocumentBody doc={doc} site={site} link />
        <aside className="rm-rail">
          <Card className="rm-review">
            <h2>
              {site.archived
                ? "Archived project"
                : approved
                  ? "Approved in demo"
                  : doc.status === "Draft"
                    ? "Review readiness"
                    : "Awaiting review"}
            </h2>
            {site.archived ? (
              <p>Restore the site to make changes.</p>
            ) : approved ? (
              <p>
                {doc.sign} approved v{doc.version} on {fmt(doc.date)}. Start a new revision to make
                changes.
              </p>
            ) : doc.status === "Draft" ? (
              <>
                <p>
                  {gaps.length
                    ? gaps.length + " of 5 sections still need text."
                    : "All five sections have text. Check the draft before sending it for review."}
                </p>
                {gaps.length ? (
                  <button className="btn primary" onClick={() => go(path + "/edit")}>
                    Complete draft <ArrowRight />
                  </button>
                ) : (
                  <button className="btn primary" onClick={() => change("In review")}>
                    <Send />
                    Submit for review
                  </button>
                )}
              </>
            ) : (
              <>
                <p>
                  Check all five sections before recording your decision on version {doc.version}.
                </p>
                <button className="btn primary" onClick={() => open("Approved")}>
                  <CheckCircle />
                  Review & approve
                </button>
                <button className="btn" onClick={() => open("Draft")}>
                  <RotateCcw />
                  Return to draft
                </button>
              </>
            )}
          </Card>
          <Card className="rm-index">
            <h2>Document sections</h2>
            <nav aria-label="Document sections">
              {sections.map(([key, label]) => (
                <button key={key} onClick={() => jump(key)}>
                  {doc[key].trim() ? <CircleCheck /> : <CircleDashed />}
                  {label}
                </button>
              ))}
            </nav>
            {doc.generator && <small>Draft assistance · {doc.generator}</small>}
          </Card>
          <Card className="rm-history">
            <h2>
              <History />
              Version history
            </h2>
            {doc.revisions?.map((v) => (
              <button key={v.version} onClick={() => view(v)}>
                <FileClock />
                View v{v.version} · {v.status}
                <ArrowRight />
              </button>
            ))}
            <ol>
              {doc.history.map((text, i) => (
                <li key={i}>{text}</li>
              ))}
            </ol>
          </Card>
          <DemoNote />
        </aside>
      </div>
      {version && (
        <Modal title={"Version " + version.version} onClose={() => view(undefined)}>
          <div className="rm-version stack">
            <DocumentBody doc={version} site={getSite(version.site) || site} />
            <RamsPdf doc={version} site={getSite(version.site) || site} />
          </div>
        </Modal>
      )}
      {review && (
        <Modal
          title={review === "Approved" ? "Review & approve" : "Return to draft"}
          onClose={() => open()}
        >
          <div className="stack rm-sign">
            <p>
              {doc.id} · v{doc.version} · {doc.title}
            </p>
            {review === "Approved" && (
              <>
                <Field label="Reviewer’s full name">
                  <input
                    autoComplete="off"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      warn("");
                    }}
                    placeholder="Enter full name"
                  />
                </Field>
                <div>
                  <small>Signature (optional)</small>
                  <SignaturePad role="Reviewer" value={ink} onChange={sign} />
                </div>
              </>
            )}
            <Field
              label={
                review === "Approved" ? "Review notes (optional)" : "Requested changes (optional)"
              }
            >
              <textarea
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={1000}
              />
            </Field>
            {review === "Approved" && <DemoNote />}
            {error && (
              <div className="late" role="alert">
                {error}
              </div>
            )}
            <div className="actions">
              <button className="btn" onClick={() => open()}>
                Cancel
              </button>
              <button className="btn primary" onClick={() => change(review)}>
                {review === "Approved" ? "Approve in demo" : "Confirm return"}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
