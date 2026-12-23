"use client";
import { useState } from "react";
import {
  ArrowLeft,
  Ban,
  CalendarDays,
  Check,
  ChevronRight,
  CircleCheck,
  CircleDashed,
  ClipboardList,
  FileSearch,
  Link2,
  Save,
  TriangleAlert,
  UserRoundCheck,
} from "lucide-react";
import { type Check as Source, type Notice, day, fmt, getSite, useStore } from "@/lib/store";
import { modules } from "@/lib/checklists";
import { markLabel } from "@/lib/inspections";
import {
  editSummary,
  findingFields,
  logNotice,
  noticeErrors,
  noticeFindings,
  noticeRequirements,
  sourceName,
} from "@/lib/notices";
import { Field, ImageInput, Modal, ProjectPicker, go } from "./ui";
import { Deadline, NoticeType, useDiscardChanges } from "./notice-ui";

type Props = {
  initial: Notice;
  isNew: boolean;
  fixedSite: boolean;
  back: string;
  save: (record: Notice) => void;
};
type ChangeSource = ReturnType<typeof findingFields>;
type RequiredField = (typeof noticeRequirements)[number][0];

export default function NoticeEditor({ initial, isNew, fixedSite, back, save }: Props) {
  const { checks, profile } = useStore();
  const [n, set] = useState(initial);
  const [dirty, touch] = useState(false);
  const [pending, busy] = useState(false);
  const [warning, warn] = useState<ReturnType<typeof noticeErrors>[number]>();
  const [replacement, confirm] = useState<ChangeSource>();
  const { leave, dialog } = useDiscardChanges(dirty || pending);
  const site = getSite(n.site);
  const sources = checks.filter((c) => c.site === n.site && !c.draft);
  const source = sources.find((c) => c.id === n.linked);
  const findings = noticeFindings(source);
  const errors = noticeErrors(n);
  const completed = noticeRequirements.length - errors.length;
  const canLink = isNew && !initial.linked;
  function patch(changes: Partial<Notice>) {
    touch(true);
    warn(undefined);
    set((current) => ({ ...current, ...changes }));
  }
  function selectSource(next?: Source, index?: number) {
    const previous = findingFields(source, n.sourceCheck);
    const fields = findingFields(next, index);
    const changed = (["title", "issue", "photo"] as const).some(
      (key) => n[key] && n[key] !== previous[key] && n[key] !== fields[key],
    );
    if (changed) confirm(fields);
    else patch(fields);
  }
  function jump(field: RequiredField) {
    const target = document.getElementById("nc-" + field);
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "center" });
  }
  function exit() {
    leave(() => go(back));
  }
  function input(
    field: RequiredField | "trade",
    label: string,
    placeholder = "",
    multiline = false,
  ) {
    const props = {
      id: "nc-" + field,
      value: n[field],
      placeholder,
      "aria-required": field !== "trade",
      "aria-invalid": warning?.field === field,
      "aria-describedby": warning?.field === field ? "notice-warning" : undefined,
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        patch({ [field]: e.target.value }),
    };
    return (
      <Field label={label}>
        {multiline ? (
          <textarea {...props} rows={4} />
        ) : (
          <input
            type={field === "due" ? "date" : "text"}
            min={field === "due" ? n.date : undefined}
            {...props}
          />
        )}
      </Field>
    );
  }
  function submit() {
    if (pending) return;
    if (errors.length) {
      warn(errors[0]);
      jump(errors[0].field);
      return;
    }
    const cleaned = {
      ...n,
      title: n.title.trim(),
      issue: n.issue.trim(),
      action: n.action.trim(),
      trade: n.trade.trim(),
      assigned: n.assigned.trim(),
      contractor: n.contractor.trim(),
    };
    const changes = isNew ? undefined : editSummary(initial, cleaned);
    if (!isNew && !changes) {
      go(back);
      return;
    }
    save(
      logNotice(cleaned, profile.name, isNew ? "Notice raised" : "Notice updated", changes, isNew),
    );
  }
  return (
    <form
      className="inspection-editor nc-editor"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <header className="editor-header">
        <div className="between">
          <div className="editor-title">
            <button className="btn" type="button" aria-label="Back" onClick={exit}>
              <ArrowLeft />
            </button>
            <h1>{isNew ? "Raise notice" : "Edit notice"}</h1>
            <span>{n.id}</span>
          </div>
          <div className="actions">
            <button type="button" className="btn" onClick={exit}>
              Cancel
            </button>
            <button className="btn primary" disabled={pending}>
              {isNew ? (
                <>
                  <Check />
                  Issue notice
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
          <div role="alert" id="notice-warning">
            <TriangleAlert />
            {warning.message}
          </div>
        )}
      </header>
      <div className="editor-layout">
        <div className="editor-body">
          <section className="card editor-block">
            <h2>
              <span className="tile pink">
                <ClipboardList />
              </span>
              Notice details
            </h2>
            <div className="nc-fields">
              <ProjectPicker
                site={site}
                locked={fixedSite || !!n.linked}
                onChange={(site) => patch({ site, assigned: getSite(site).lead })}
              />
              <fieldset className="nc-choices">
                <legend>Notice type</legend>
                <div>
                  {(["Improvement", "Prohibition"] as const).map((type) => (
                    <button
                      type="button"
                      key={type}
                      className={type === "Prohibition" ? "red" : "amber"}
                      aria-pressed={type === n.type}
                      onClick={() => patch({ type })}
                    >
                      {type === "Prohibition" ? <Ban /> : <TriangleAlert />}
                      {type}
                      {type === n.type && <Check />}
                    </button>
                  ))}
                </div>
              </fieldset>
              {canLink && sources.length > 0 && (
                <Field label="Linked record (optional)">
                  <select
                    value={n.linked}
                    disabled={pending}
                    onChange={(e) => selectSource(sources.find((c) => c.id === e.target.value))}
                  >
                    <option value="">Standalone notice</option>
                    {sources.map((c) => (
                      <option key={c.id} value={c.id}>
                        {modules[c.kind].name} · {c.id} · {fmt(c.date)}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
              {!canLink && n.linked && (
                <div className="nc-source">
                  <Link2 />
                  <div>
                    <small>Linked record</small>
                    <b>
                      {n.linked}
                      {source && " · " + sourceName(source, isNew ? undefined : n.sourceCheck)}
                    </b>
                  </div>
                </div>
              )}
              {isNew && !!findings.length && (
                <Field label="Source finding">
                  <select
                    value={n.sourceCheck}
                    disabled={pending}
                    onChange={(e) => selectSource(source, Number(e.target.value))}
                  >
                    {findings.map((f) => (
                      <option key={f.number} value={f.number}>
                        {f.number}. {f.name} · {markLabel(f.mark)}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
              {input("title", "Notice title", "Summarise the issue")}
            </div>
          </section>
          <section className="card editor-block">
            <h2>
              <span className="tile pink">
                <UserRoundCheck />
              </span>
              Responsibility &amp; deadline
            </h2>
            <div className="formgrid">
              {input("assigned", "Assigned to", "Full name")}
              {input("contractor", "Subcontractor or internal team", "Team or company")}
              {input("trade", "Trade (optional)", "e.g. Joinery")}
              <div>
                {input("due", "Action due date")}
                <div className="nc-date-shortcuts">
                  {[0, 7, 14].map((d) => (
                    <button
                      key={d}
                      type="button"
                      aria-pressed={n.due === day(d)}
                      onClick={() => patch({ due: day(d) })}
                    >
                      {d ? "+" + d + " days" : "Today"}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>
          <section className="card editor-block">
            <h2>
              <span className="tile pink">
                <FileSearch />
              </span>
              Finding &amp; corrective action
            </h2>
            <div className="nc-fields">
              {input(
                "issue",
                "Defective work or unsafe practice",
                "Describe what was found and where",
                true,
              )}
              <ImageInput
                value={n.photo}
                set={(photo) => patch({ photo })}
                label="Add finding photo"
                onBusy={busy}
              />
              {input(
                "action",
                "Proposed corrective action",
                "Describe the work needed to resolve this finding",
                true,
              )}
            </div>
          </section>
        </div>
        <aside className="card nc-summary editor-guide">
          <div className="editor-summary">
            <div className="between">
              <h2>Notice summary</h2>
              <NoticeType type={n.type} />
            </div>
            <h3>{n.title || "Untitled notice"}</h3>
            <p>
              {site.name} · {site.ref}
            </p>
            <div className="nc-calendar">
              <CalendarDays />
              <div>
                <small>Action due date</small>
                <Deadline n={n} />
              </div>
            </div>
            <dl className="nc-data">
              <div>
                <dt>Issued by</dt>
                <dd>{n.by}</dd>
              </div>
              <div>
                <dt>Issue date</dt>
                <dd>{fmt(n.date)}</dd>
              </div>
              <div>
                <dt>Assigned to</dt>
                <dd>{n.assigned.trim() || "Unassigned"}</dd>
              </div>
            </dl>
          </div>
          <div className="nc-readiness">
            <div className="between">
              <b>Required fields</b>
              <span aria-live="polite">
                {completed} / {noticeRequirements.length}
              </span>
            </div>
            <div className="track">
              <span style={{ width: (completed / noticeRequirements.length) * 100 + "%" }} />
            </div>
            {errors.length ? (
              <button className="link" type="button" onClick={() => jump(errors[0].field)}>
                <CircleDashed />
                Next incomplete field
                <ChevronRight />
              </button>
            ) : (
              <span className="nc-ready">
                <CircleCheck />
                {isNew ? "Ready to issue" : "Ready to save"}
              </span>
            )}
          </div>
        </aside>
      </div>
      {dialog}
      {replacement && (
        <Modal title="Replace finding details?" onClose={() => confirm(undefined)}>
          <p>
            Changing the source replaces the title, finding description and photo. Your corrective
            action and assignment will stay in place.
          </p>
          <div className="actions mt-5 justify-end">
            <button type="button" className="btn" onClick={() => confirm(undefined)}>
              Keep editing
            </button>
            <button
              type="button"
              className="btn primary"
              onClick={() => {
                patch(replacement);
                confirm(undefined);
              }}
            >
              Replace details
            </button>
          </div>
        </Modal>
      )}
    </form>
  );
}
