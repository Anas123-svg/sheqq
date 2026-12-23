"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, FileText, LoaderCircle, Sparkles, WandSparkles } from "lucide-react";
import { type Rams, getSite, templates } from "@/lib/store";
import { categoryOf, missing, sectionKeys, sections, type Section } from "@/lib/rams";
import {
  aiDraft,
  browserModel,
  modelStatus,
  localDraft,
  conditions,
  applyDraft,
} from "@/lib/rams-generator";
import { Field } from "./ui";
import { DemoNote, jump } from "./rams-ui";
import RamsProject from "./rams-project";

type Props = {
  initial: Rams;
  locked: boolean;
  focus?: Section;
  onCancel: () => void;
  onContinue: (project: Rams) => void;
  onApply: (next: Rams, project: Rams) => void;
};
export default function RamsGenerator({
  initial,
  locked,
  focus,
  onCancel,
  onContinue,
  onApply,
}: Props) {
  const [doc, set] = useState(initial);
  const [keys, select] = useState<Section[]>(() =>
    focus ? [focus] : missing(initial).length ? missing(initial) : sectionKeys,
  );
  const [status, ready] = useState("checking");
  const [useAI, toggle] = useState(false);
  const [busy, start] = useState(false);
  const [percent, progress] = useState<number>();
  const [error, warn] = useState("");
  const [invalid, requireTitle] = useState(false);
  const task = useRef<AbortController | null>(null);
  useEffect(() => {
    let active = true;
    modelStatus(browserModel()).then((state) => {
      if (active) {
        ready(state);
        toggle(state === "available");
      }
    });
    return () => {
      active = false;
      task.current?.abort();
    };
  }, []);
  const canUseAI = ["available", "downloadable", "downloading"].includes(status);
  const downloading = useAI && status !== "available";
  const chosen = doc.conditions || [];
  const replacing = keys.filter((k) => initial[k].trim()).length;
  const example =
    templates.find(([name]) => name === categoryOf(doc))?.[1] ||
    "New partitions and finishes in the reception area";
  function update(values: Partial<Rams>) {
    set((prev) => ({ ...prev, ...values }));
    warn("");
    requireTitle(false);
  }
  async function generate() {
    if (!keys.length || busy) return;
    if (!doc.title.trim()) {
      requireTitle(true);
      jump("title");
      return;
    }
    const site = getSite(doc.site);
    const current = new AbortController();
    task.current = current;
    warn("");
    start(true);
    progress(undefined);
    try {
      let result;
      if (useAI) {
        const model = browserModel();
        if (!model) throw new Error("Browser model unavailable");
        result = await aiDraft(model, doc, site, keys, current.signal, progress);
      } else result = localDraft(doc, site);
      if (!current.signal.aborted)
        onApply(applyDraft(doc, keys, result, useAI ? "Browser AI" : "Local demo"), doc);
    } catch {
      if (!current.signal.aborted)
        warn(
          "The model could not complete the requested sections. Retry or select Local demo. Your text is unchanged.",
        );
    } finally {
      if (task.current === current) {
        task.current = null;
        start(false);
      }
    }
  }
  return (
    <>
      <div className="rm-head between">
        <div className="editor-title">
          <button className="btn" aria-label="Back to editor" onClick={onCancel}>
            <ArrowLeft />
          </button>
          <h1>AI RAMS generator</h1>
        </div>
        <button className="link" disabled={busy} onClick={() => onContinue(doc)}>
          <FileText />
          Continue in editor
        </button>
      </div>
      <div className="rm-layout">
        <fieldset className="rm-main" disabled={busy}>
          <RamsProject doc={doc} locked={locked} update={update} generating error={invalid} />
          <div className="card rm-block">
            <div className="between">
              <h2>
                <WandSparkles />
                Work brief
              </h2>
              <button
                className="link"
                disabled={!!doc.brief?.trim()}
                onClick={() =>
                  update({
                    title: doc.title.trim() || "Reception fit-out",
                    brief:
                      example +
                      ". The building remains occupied. Deliveries share the east entrance with staff.",
                  })
                }
              >
                Use example
              </button>
            </div>
            <Field label="Work description">
              <textarea
                rows={5}
                maxLength={3000}
                value={doc.brief || ""}
                onChange={(e) => update({ brief: e.target.value })}
                placeholder="Describe the area, tasks, equipment, people nearby and site restrictions…"
              />
            </Field>
            <div className="rm-conditions" role="group" aria-label="Site conditions">
              <h3>
                Site conditions <span>Optional</span>
              </h3>
              {conditions.map((item) => (
                <button
                  key={item}
                  aria-pressed={chosen.includes(item)}
                  onClick={() =>
                    update({
                      conditions: chosen.includes(item)
                        ? chosen.filter((x) => x !== item)
                        : [...chosen, item],
                    })
                  }
                >
                  {chosen.includes(item) && <Check />}
                  {item}
                </button>
              ))}
            </div>
          </div>
        </fieldset>
        <aside className="rm-rail">
          <div className="card rm-assist">
            <h2>
              <span className="tile pink">
                <Sparkles />
              </span>
              Draft settings
            </h2>
            {canUseAI ? (
              <Field label="Drafting engine">
                <select
                  disabled={busy}
                  value={useAI ? "ai" : "demo"}
                  onChange={(e) => {
                    toggle(e.target.value === "ai");
                    warn("");
                  }}
                >
                  <option value="ai">
                    Browser AI{status === "available" ? "" : " · download required"}
                  </option>
                  <option value="demo">Local demo</option>
                </select>
              </Field>
            ) : null}
            <p>
              {status === "checking"
                ? "Checking browser AI…"
                : downloading
                  ? "The browser model requires a download of several GB. Choose Local demo to skip it."
                  : useAI
                    ? "AI drafts run on this device. Review each section before saving."
                    : (canUseAI ? "" : "Browser AI is unavailable here. ") +
                      "Local demo matches your brief to sample text on this device."}
            </p>
            <fieldset disabled={busy} className="rm-targets">
              <legend>Sections to generate</legend>
              {sections.map(([key, label]) => (
                <label key={key}>
                  <input
                    type="checkbox"
                    checked={keys.includes(key)}
                    onChange={(e) =>
                      select(e.target.checked ? [...keys, key] : keys.filter((k) => k !== key))
                    }
                  />
                  {label}
                </label>
              ))}
            </fieldset>
            {!!replacing && (
              <small>
                {replacing} existing {replacing === 1 ? "section will" : "sections will"} be
                replaced in the editor. You can undo this before editing.
              </small>
            )}
            {!keys.length && <small role="alert">Select at least one section.</small>}
            {error && (
              <div role="alert" className="late">
                {error}
              </div>
            )}
            {busy ? (
              <>
                <p role="status">
                  <LoaderCircle className="rm-spin" />
                  {percent != null && percent < 100
                    ? "Downloading model · " + percent + "%"
                    : "Drafting sections…"}
                </p>
                <button
                  className="btn"
                  onClick={() => {
                    task.current?.abort();
                    task.current = null;
                    start(false);
                  }}
                >
                  Cancel generation
                </button>
              </>
            ) : (
              <button
                className="btn primary"
                disabled={!keys.length || status === "checking"}
                onClick={generate}
              >
                <Sparkles />
                {downloading ? "Download & generate" : "Generate draft"}
              </button>
            )}
          </div>
          <DemoNote />
        </aside>
      </div>
    </>
  );
}
