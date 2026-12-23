"use client";
import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CircleDashed,
  Eye,
  FilePenLine,
  PenLine,
  Save,
  Sparkles,
  Undo2,
} from "lucide-react";
import { type Rams, getSite, useStore } from "@/lib/store";
import { sections, missing, recordChange, type Section } from "@/lib/rams";
import { Modal, go } from "./ui";
import { DemoNote, DocumentBody, jump, sectionIcons } from "./rams-ui";
import RamsGenerator from "./rams-generator";
import RamsProject from "./rams-project";

type Props = {
  initial: Rams;
  mode?: string;
  locked: boolean;
  back: string;
  save: (doc: Rams) => void;
};
export default function RamsEditor({ initial, mode, locked, back, save }: Props) {
  const actor = useStore((s) => s.profile.name);
  const [original] = useState(initial);
  const [doc, set] = useState(initial);
  const [assist, open] = useState<"all" | Section | null>(mode === "ai" ? "all" : null);
  const [before, retain] = useState<Rams>();
  const [preview, show] = useState(false);
  const [confirm, discard] = useState(false);
  const [validate, check] = useState<"review" | "title" | null>(null);
  const site = getSite(doc.site);
  const gaps = missing(doc);
  const incomplete = validate === "review" && gaps.length > 0;
  const invalid = !!validate && !doc.title.trim();
  const title = mode === "edit" ? "Edit RAMS" : mode === "copy" ? "Duplicate RAMS" : "New RAMS";
  function update(patch: Partial<Rams>) {
    retain(undefined);
    set((prev) => ({ ...prev, ...patch }));
  }
  function backToEditor() {
    open(null);
    show(false);
    window.scrollTo(0, 0);
  }
  function generate(key: "all" | Section) {
    open(key);
    window.scrollTo(0, 0);
  }
  function submit(status: "Draft" | "In review") {
    const review = status === "In review";
    if (!doc.title.trim() || (review && gaps.length)) {
      check(review ? "review" : "title");
      const field = !doc.title.trim() ? "title" : gaps[0];
      jump(field);
      return;
    }
    save(recordChange(doc, status, actor));
  }
  const actions = (
    <div className="actions">
      <button className="btn" onClick={() => submit("Draft")}>
        <Save />
        Save draft
      </button>
      <button className="btn primary" onClick={() => submit("In review")}>
        Submit for review
        <ArrowRight />
      </button>
    </div>
  );
  if (assist)
    return (
      <div className="rm-page">
        <RamsGenerator
          initial={doc}
          locked={locked}
          focus={assist === "all" ? undefined : assist}
          onCancel={backToEditor}
          onContinue={(project) => {
            set(project);
            retain(undefined);
            check(null);
            backToEditor();
          }}
          onApply={(next, project) => {
            retain(project);
            set(next);
            check(null);
            backToEditor();
          }}
        />
      </div>
    );
  return (
    <div className="rm-page">
      <div className="rm-head between">
        <div className="editor-title">
          <button
            className="btn"
            aria-label={preview ? "Back to editor" : "Back"}
            onClick={() => (preview ? backToEditor() : doc !== original ? discard(true) : go(back))}
          >
            <ArrowLeft />
          </button>
          <h1>{preview ? "Document preview" : title}</h1>
          <span>
            {doc.id} · v{doc.version}
          </span>
        </div>
        {preview ? (
          <button className="btn" onClick={backToEditor}>
            <PenLine />
            Continue editing
          </button>
        ) : (
          actions
        )}
      </div>
      {before && !preview && (
        <div className="rm-alert">
          <Sparkles />
          <span>
            <b>{doc.generator} draft ready.</b> Check the suggested text before submitting.
          </span>
          <button
            className="link"
            onClick={() => {
              set(before);
              retain(undefined);
              check(null);
            }}
          >
            <Undo2 />
            Undo generation
          </button>
        </div>
      )}
      <div className="rm-layout">
        {preview ? (
          <DocumentBody doc={doc} site={site} />
        ) : (
          <div className="rm-main">
            <RamsProject doc={doc} locked={locked} update={update} error={invalid} />
            {doc.site !== original.site &&
              sections.some(([key]) => doc[key].includes(getSite(original.site).name)) && (
                <div className="rm-alert" role="alert">
                  The text still refers to {getSite(original.site).name}. Check each section for the
                  new project.
                </div>
              )}
            {initial.revisions?.[0]?.status === "Approved" && (
              <div className="rm-alert">
                <FilePenLine />
                Saving creates version {doc.version}. The previous approval stays with version{" "}
                {doc.version - 1}.
              </div>
            )}
            <div className="card rm-inputs">
              {sections.map(([key, label, help]) => {
                const Icon = sectionIcons[key];
                const showError = incomplete && gaps.includes(key);
                return (
                  <div key={key} className="rm-section">
                    <div className="between">
                      <h3>
                        <span className="tile blue">
                          <Icon />
                        </span>
                        <label htmlFor={"rm-" + key}>{label}</label>
                      </h3>
                      <button
                        className="link"
                        aria-label={"Generate " + label}
                        onClick={() => generate(key)}
                      >
                        <Sparkles />
                        Generate
                      </button>
                    </div>
                    <div className="field">
                      <textarea
                        id={"rm-" + key}
                        aria-invalid={showError}
                        rows={key === "method" || key === "risks" ? 6 : 4}
                        placeholder={help}
                        value={doc[key]}
                        onChange={(e) => update({ [key]: e.target.value })}
                      />
                      {showError && (
                        <span role="alert" className="late">
                          Complete this section before review.
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="formfoot">
              <button
                className="link"
                onClick={() => (doc === original ? go(back) : discard(true))}
              >
                Cancel
              </button>
              {actions}
            </div>
          </div>
        )}
        <aside className="rm-rail rm-sticky">
          {!preview && (
            <div className="card rm-prompt">
              <h2>
                <Sparkles />
                AI drafting
              </h2>
              <p>Turn a brief into five editable sections, or choose just the ones you need.</p>
              <button className="btn" onClick={() => generate("all")}>
                <Sparkles />
                Generate with AI
              </button>
            </div>
          )}
          <div className="card rm-index">
            <div className="between">
              <h2>Document sections</h2>
              <span aria-live="polite">{5 - gaps.length} / 5</span>
            </div>
            <div className="track">
              <span style={{ width: (5 - gaps.length) * 20 + "%" }} />
            </div>
            <nav aria-label="Document sections">
              {sections.map(([key, label]) => (
                <button key={key} onClick={() => jump(key)}>
                  {gaps.includes(key) ? <CircleDashed /> : <CheckCircle2 />}
                  {label}
                </button>
              ))}
            </nav>
            {incomplete && (
              <p className="late" role="alert">
                Complete all five sections to submit.
              </p>
            )}
            {preview ? (
              <button className="btn" onClick={backToEditor}>
                <PenLine />
                Continue editing
              </button>
            ) : (
              <button
                className="btn"
                onClick={() => {
                  show(true);
                  window.scrollTo(0, 0);
                }}
              >
                <Eye />
                Preview document
              </button>
            )}
          </div>
          <DemoNote />
        </aside>
      </div>
      {confirm && (
        <Modal title="Discard unsaved changes?" onClose={() => discard(false)}>
          <div className="stack">
            <p>Your edits to this version will be lost.</p>
            <div className="actions">
              <button className="btn" onClick={() => discard(false)}>
                Keep editing
              </button>
              <button className="btn danger" onClick={() => go(back)}>
                Discard changes
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
