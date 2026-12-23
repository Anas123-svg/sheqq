"use client";

import { useState } from "react";
import { Download, FileChartColumn, Files, TableProperties } from "lucide-react";
import { type Kind, modules } from "@/lib/checklists";
import { useStore } from "@/lib/store";
import {
  reportData,
  viewTable,
  type RegisterFilters,
  type Report,
  type ReportView,
  type ReportFilters,
} from "@/lib/reports";
import { rangeLabel } from "@/lib/report-dates";
import { type ReportFormat, makeReportPdf } from "@/lib/report-pdf";
import { Field, Modal, toast } from "./ui";
import ReportPeriod from "./report-period";

export function ScopeFields({
  filters,
  onChange,
}: {
  filters: ReportFilters;
  onChange: (filters: ReportFilters) => void;
}) {
  const { sites, checks, notices } = useStore();
  const people = Array.from(
    new Set([
      ...checks.filter((c) => !c.draft).map((c) => c.lead),
      ...notices.map((n) => n.assigned),
    ]),
  )
    .filter(Boolean)
    .sort();
  return (
    <div className="rp-scope">
      <Field label="Site">
        <select
          value={filters.site}
          onChange={(e) => onChange({ ...filters, site: e.target.value })}
        >
          <option value="">All active sites</option>
          {sites.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
              {s.archived ? " (archived)" : ""}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Inspection type">
        <select
          value={filters.kind}
          onChange={(e) => onChange({ ...filters, kind: e.target.value as Kind | "" })}
        >
          <option value="">All types</option>
          {Object.entries(modules).map(([key, m]) => (
            <option key={key} value={key}>
              {m.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Person in control">
        <select
          value={filters.person}
          onChange={(e) => onChange({ ...filters, person: e.target.value })}
        >
          <option value="">All people</option>
          {people.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </Field>
    </div>
  );
}

type Props = {
  current: Report;
  view: ReportView;
  register: RegisterFilters;
  onClose: () => void;
  onDownload: (report: Report, format: ReportFormat) => void;
};
export default function ReportGenerator({ current, view, register, onClose, onDownload }: Props) {
  const db = useStore();
  const [range, change] = useState(current.range);
  const [filters, filter] = useState(current.filters);
  const [format, choose] = useState<ReportFormat>(view === "Summary" ? "summary" : "table");
  const [busy, working] = useState(false);
  const [error, warn] = useState("");
  const report = reportData(db, range, filters);
  const table = viewTable(report, view, register);
  const available =
    format === "table" ? table.rows.length > 0 : !!(report.records.length || report.notices.length);
  const choices = [
    [
      "summary",
      "Executive summary",
      "One page with performance, findings and open notices",
      FileChartColumn,
    ],
    ["full", "Full report", "Summary, site, person and monthly tables, records and notices", Files],
    ["table", view, "Current table with its selected filters and columns", TableProperties],
  ] as const;
  async function download() {
    working(true);
    warn("");
    try {
      const doc = await makeReportPdf(report, format, view, table);
      doc.save(
        "SHEQ " +
          (format === "table" ? view : format) +
          " " +
          range.from +
          " to " +
          range.to +
          ".pdf",
      );
      onDownload(report, format);
      toast("PDF generated");
    } catch {
      warn("The PDF could not be created. Please try again.");
    } finally {
      working(false);
    }
  }
  return (
    <Modal
      title="Generate report"
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <fieldset disabled={busy} className="rp-generator">
        <div>
          <h3>Reporting period</h3>
          <ReportPeriod range={range} onChange={change} />
        </div>
        <ScopeFields filters={filters} onChange={filter} />
        <fieldset className="rp-formats">
          <legend>PDF contents</legend>
          {choices.map(([key, title, description, Icon]) =>
            key === "table" && view === "Summary" ? null : (
              <label key={key}>
                <Icon />
                <span>
                  <b>{title}</b>
                  <small>{description}</small>
                </span>
                <input
                  type="radio"
                  name="report-format"
                  value={key}
                  checked={format === key}
                  onChange={() => choose(key)}
                />
              </label>
            ),
          )}
        </fieldset>
        <div className="rp-preview" aria-live="polite">
          <b>
            {!available
              ? "No matching records"
              : format === "table"
                ? table.rows.length + " matching " + (table.rows.length === 1 ? "row" : "rows")
                : report.records.length +
                  " completed " +
                  (report.records.length === 1 ? "record" : "records") +
                  " · " +
                  report.notices.length +
                  " " +
                  (report.notices.length === 1 ? "notice" : "notices")}
          </b>
          <small>
            {rangeLabel(range)} · {report.caption}
          </small>
        </div>
        {error && <p role="alert">{error}</p>}
        <div className="actions rp-foot">
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn primary" disabled={!available || busy} onClick={download}>
            <Download />
            {busy ? "Generating…" : "Download PDF"}
          </button>
        </div>
      </fieldset>
    </Modal>
  );
}
