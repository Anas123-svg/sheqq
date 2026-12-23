"use client";

import { useEffect, useState } from "react";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronsDownUp,
  ChevronsUpDown,
  ClipboardCheck,
  FileText,
  MessageSquarePlus,
  PenLine,
  Save,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import { type Answer, type Mark } from "@/lib/checklists";
import { type Check, day, getSite } from "@/lib/store";
import {
  inspectionIssue,
  inspectionSections,
  markLabel,
  matchChecks,
  observationLabel,
  visitLabels,
} from "@/lib/inspections";
import { signers } from "@/lib/signatures";
import { Card, Empty, Field, ImageInput, Modal, SearchBox, ProjectPicker, go } from "./ui";
import { SignaturePad } from "./signature-pad";
import { InspectionGuide } from "./inspection-guide";
import { CheckIndex } from "./check-index";

type Props = {
  initial: Check;
  isNew: boolean;
  locked: boolean;
  back: string;
  onSave: (record: Check) => void;
};

function Marks({
  name,
  mark,
  change,
  observation,
}: {
  name: string;
  mark?: Mark;
  change: (mark?: Mark) => void;
  observation: boolean;
}) {
  const choices: Mark[] = observation ? [10, 5, 0] : [-1, 0, 5, 10];
  return (
    <div className="editor-marks" role="group" aria-label={name}>
      {choices.map((m) => (
        <button
          type="button"
          key={m}
          aria-pressed={m === mark}
          title={
            mark === m
              ? "Clear this answer"
              : m === -1
                ? "Not applicable"
                : markLabel(m) + " · " + m
          }
          className={m === -1 ? "muted" : markLabel(m).toLowerCase()}
          onClick={() => change(mark === m ? undefined : m)}
        >
          {m === -1 ? (
            "N/A"
          ) : (
            <>
              <i />
              {observation ? (
                observationLabel(m)
              ) : (
                <>
                  {m}
                  <span className="sr-only"> {markLabel(m)}</span>
                </>
              )}
            </>
          )}
        </button>
      ))}
    </div>
  );
}

export default function VisitEditor({ initial, isNew, locked, back, onSave }: Props) {
  const [record, set] = useState(initial);
  const [open, expand] = useState([0]);
  const [notes, showNotes] = useState<Record<number, boolean>>({});
  const [query, search] = useState("");
  const [current, setCurrent] = useState("visit");
  const [warning, warn] = useState<ReturnType<typeof inspectionIssue>>();
  const [pending, updatePending] = useState(0);
  const [confirm, setConfirm] = useState<"leave" | "site" | null>(null);
  const [nextSite, setNextSite] = useState("");
  const observation = record.kind === "observations";
  const labels = visitLabels(record.kind);
  const sections = inspectionSections(record.answers, record.kind);
  // A row must stay visible while its comment is being changed.
  const matches = matchChecks(sections, query, "All checks", false);
  const allOpen = matches.every((s) => open.includes(s.index));
  const site = getSite(record.site);
  const title = (isNew ? "New " : initial.draft ? "Resume " : "Edit ") + labels.name.toLowerCase();
  const dirty = record !== initial;

  useEffect(() => {
    if (!dirty) return;
    const leave = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", leave);
    return () => window.removeEventListener("beforeunload", leave);
  }, [dirty]);

  useEffect(() => {
    const elements = Array.from(
      document.querySelectorAll<HTMLElement>(".editor-body [data-chapter]"),
    );
    function update() {
      const active = elements.filter((el) => el.getBoundingClientRect().top <= 150).at(-1);
      const end = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      setCurrent(end ? "signoff" : active?.id || "visit");
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [open, query]);

  function patch(changes: Partial<Check>) {
    warn(undefined);
    set((r) => ({ ...r, ...changes }));
  }
  function changeSite(value: string) {
    const lead = getSite(value).lead;
    patch({
      site: value,
      lead,
      present: lead,
      sign: "",
      manager: "",
      signInk: [],
      managerInk: [],
    });
  }
  function changeAnswer(index: number, changes: Partial<Answer>) {
    warn(undefined);
    if (changes.mark === 0 || changes.mark === 5) showNotes((prev) => ({ ...prev, [index]: true }));
    set((r) => ({
      ...r,
      answers: r.answers.map((a, i) => (i === index ? { ...a, ...changes } : a)),
    }));
  }
  function busy(loading: boolean) {
    updatePending((n) => n + (loading ? 1 : -1));
  }
  function jump(target: string) {
    const group = sections.find(
      (s) =>
        "section-" + s.index === target ||
        s.checks.some((q) => "answer-" + (q.number - 1) === target),
    );
    if (group) {
      search("");
      expand((prev) => (prev.includes(group.index) ? prev : [...prev, group.index]));
    }
    requestAnimationFrame(() => {
      const el = document.getElementById(target);
      if (!el) return;
      const control = el.matches("input,textarea")
        ? el
        : el.querySelector<HTMLElement>("button,textarea,input,select:not(:disabled)");
      control?.focus({ preventScroll: true });
      el.scrollIntoView({ block: "start" });
      setCurrent(
        group ? "section-" + group.index : el.closest<HTMLElement>("[data-chapter]")?.id || target,
      );
    });
  }
  function save(draft: boolean) {
    if (pending) return;
    const issue = inspectionIssue(record, draft);
    warn(issue);
    if (issue) {
      jump(issue.field);
      return;
    }
    onSave({
      ...record,
      draft,
      by: record.by.trim(),
      lead: record.lead.trim(),
      sign: record.sign.trim(),
      manager: record.manager.trim(),
    });
  }
  function input(field: "date" | "by" | "lead" | "present" | "sign" | "manager", label: string) {
    const date = field === "date";
    return (
      <Field label={label}>
        <input
          id={field}
          type={date ? "date" : "text"}
          max={date ? day() : undefined}
          placeholder={field === "present" ? "Names of attendees" : "Full name"}
          value={record[field]}
          aria-required={field !== "present"}
          aria-invalid={warning?.field === field}
          aria-describedby={warning?.field === field ? "inspection-warning" : undefined}
          onChange={(e) => patch({ [field]: e.target.value })}
        />
      </Field>
    );
  }
  function exit() {
    if (dirty || pending) setConfirm("leave");
    else go(back);
  }
  return (
    <form
      className={observation ? "inspection-editor observation-editor" : "inspection-editor"}
      noValidate
      onKeyDown={(e) => {
        if (e.key === "Enter" && e.target instanceof HTMLInputElement && e.target.type === "search")
          e.preventDefault();
      }}
      onSubmit={(e) => {
        e.preventDefault();
        save(false);
      }}
    >
      <header className="editor-header">
        <div className="between">
          <div className="editor-title">
            <button className="btn" aria-label="Back" title="Back" type="button" onClick={exit}>
              <ArrowLeft />
            </button>
            <h1>{title}</h1>
            <span>{record.id}</span>
          </div>
          <div className="actions">
            {initial.draft ? (
              <button type="button" className="btn" disabled={!!pending} onClick={() => save(true)}>
                <Save />
                Save draft
              </button>
            ) : (
              <button type="button" className="btn" onClick={exit}>
                Cancel
              </button>
            )}
            <button className="btn primary" disabled={!!pending}>
              {initial.draft ? (
                <>
                  <CheckCircle2 />
                  Submit {labels.name.toLowerCase()}
                </>
              ) : (
                <>
                  <Save />
                  Save changes
                </>
              )}
            </button>
          </div>
        </div>
        {warning && (
          <div role="alert" id="inspection-warning">
            <TriangleAlert />
            {warning.message}
          </div>
        )}
      </header>
      <div className="editor-layout">
        <InspectionGuide
          record={record}
          sections={sections}
          current={current}
          jump={jump}
          next={() => jump("answer-" + record.answers.findIndex((a) => a.mark == null))}
        />
        <div className="editor-body">
          <section id="visit" data-chapter className="card editor-block">
            <h2>
              <span className="tile pink">
                <CalendarDays />
              </span>
              Visit details
            </h2>
            <div className="editor-fields">
              <ProjectPicker
                site={site}
                locked={locked}
                onChange={(value) => {
                  if (signers.some((s) => record[s.name].trim() || record[s.ink]?.length)) {
                    setNextSite(value);
                    setConfirm("site");
                  } else changeSite(value);
                }}
              />
              {input("date", "Visit date")}
              {input("by", labels.person)}
              {input("lead", "Person in control")}
              {input("present", "In attendance")}
            </div>
          </section>
          <Card className="editor-checklist">
            {!observation && (
              <div className="editor-tools">
                <h2>
                  <span className="tile pink">
                    <ClipboardCheck />
                  </span>
                  Inspection checklist
                </h2>
                <SearchBox
                  value={query}
                  placeholder="Search checks…"
                  onChange={(value) => {
                    search(value);
                    expand(value.trim() ? sections.map((s) => s.index) : [0]);
                  }}
                />
                <button
                  type="button"
                  className="link"
                  disabled={!matches.length}
                  onClick={() => expand(allOpen ? [] : matches.map((s) => s.index))}
                >
                  {allOpen && matches.length ? (
                    <>
                      <ChevronsDownUp />
                      Collapse all
                    </>
                  ) : (
                    <>
                      <ChevronsUpDown />
                      Expand all
                    </>
                  )}
                </button>
              </div>
            )}
            {matches.map((s) => {
              const expanded = open.includes(s.index);
              const Heading = observation ? "h2" : "h3";
              return (
                <section
                  key={s.index}
                  data-chapter
                  id={"section-" + s.index}
                  className="review-section"
                >
                  <Heading>
                    <button
                      type="button"
                      aria-expanded={expanded}
                      aria-controls={"items-" + s.index}
                      onClick={() =>
                        expand(expanded ? open.filter((i) => i !== s.index) : [...open, s.index])
                      }
                    >
                      {observation ? (
                        <span className="tile pink">
                          <ShieldCheck />
                        </span>
                      ) : (
                        <span className="chapterindex">{s.index + 1}</span>
                      )}
                      <span>{s.title}</span>
                      <small>
                        {s.answered} / {s.checks.length}
                        {observation && " answered"}
                      </small>
                      <ChevronDown />
                    </button>
                  </Heading>
                  <ol id={"items-" + s.index} hidden={!expanded}>
                    {expanded &&
                      s.visible.map((item) => {
                        const index = item.number - 1;
                        const visible =
                          notes[index] ?? Boolean(item.finding || item.note || item.photo);
                        const hasEvidence = !!(item.photo || item.note?.trim());
                        const id = "answer-" + index;
                        return (
                          <li
                            className="editor-check"
                            key={id}
                            id={id}
                            data-missing={warning?.field === id}
                          >
                            <div className="editor-checkline">
                              <CheckIndex number={item.number} observation={observation} />
                              <span>{item.name}</span>
                              <Marks
                                observation={observation}
                                name={item.name}
                                mark={item.mark}
                                change={(mark) => changeAnswer(index, { mark })}
                              />
                              <button
                                type="button"
                                className="icon"
                                aria-label={"Evidence for " + item.name}
                                aria-expanded={visible}
                                title={visible ? "Hide evidence" : "Show evidence"}
                                data-evidence={hasEvidence}
                                onClick={() => showNotes({ ...notes, [index]: !visible })}
                              >
                                <MessageSquarePlus />
                              </button>
                            </div>
                            {visible && (
                              <div className="editor-evidence">
                                <textarea
                                  rows={2}
                                  placeholder="Finding or comment"
                                  aria-label={item.name + " comment"}
                                  value={item.note || ""}
                                  onChange={(e) =>
                                    changeAnswer(index, {
                                      note: e.target.value,
                                    })
                                  }
                                />
                                <ImageInput
                                  label="Add photo"
                                  value={item.photo || ""}
                                  set={(photo) => changeAnswer(index, { photo })}
                                  onBusy={busy}
                                />
                              </div>
                            )}
                          </li>
                        );
                      })}
                  </ol>
                </section>
              );
            })}
            {!matches.length && (
              <Empty text="No matching checks">
                <button
                  type="button"
                  className="link"
                  onClick={() => {
                    search("");
                    expand([0]);
                  }}
                >
                  Clear search
                </button>
              </Empty>
            )}
          </Card>
          <section data-chapter id="comments" className="card editor-block">
            <h2>
              <span className="tile pink">
                <FileText />
              </span>
              Notes &amp; evidence
            </h2>
            <div className="formgrid">
              <Field label={labels.comments}>
                <textarea
                  value={record.notes}
                  placeholder="Add visit notes"
                  onChange={(e) => patch({ notes: e.target.value })}
                />
              </Field>
              <Field label="Advisory">
                <textarea
                  value={record.advice}
                  placeholder="Record advice or next steps"
                  onChange={(e) => patch({ advice: e.target.value })}
                />
              </Field>
              <div className="full">
                <ImageInput
                  label="Add visit photo"
                  value={record.photo}
                  set={(photo) => patch({ photo })}
                  onBusy={busy}
                />
              </div>
            </div>
          </section>
          <section data-chapter id="signoff" className="card editor-block">
            <h2>
              <span className="tile pink">
                <PenLine />
              </span>
              Sign-off
            </h2>
            <p>
              Enter both full names to sign off. You can also draw in each box with a mouse, pen or
              finger.
            </p>
            <div className="editor-signers">
              {signers.map(({ role, name, ink }) => (
                <div key={name}>
                  {input(name, role)}
                  <SignaturePad
                    role={role}
                    value={record[ink] || []}
                    onChange={(strokes) => patch({ [ink]: strokes })}
                  />
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
      {confirm && (
        <Modal
          title={confirm === "site" ? "Change project site?" : "Discard changes?"}
          onClose={() => setConfirm(null)}
        >
          <p>
            {confirm === "site"
              ? "Changing the site clears both sign-offs and updates the site contacts. Your answers and evidence will stay in the form."
              : "Unsaved answers, photos and signatures will be lost."}
          </p>
          <div className="actions mt-5 justify-end">
            <button type="button" className="btn" onClick={() => setConfirm(null)}>
              Keep editing
            </button>
            <button
              type="button"
              className="btn primary"
              onClick={() => {
                if (confirm === "site") changeSite(nextSite);
                else go(back);
                setConfirm(null);
              }}
            >
              {confirm === "site" ? "Change site" : "Discard changes"}
            </button>
          </div>
        </Modal>
      )}
    </form>
  );
}
