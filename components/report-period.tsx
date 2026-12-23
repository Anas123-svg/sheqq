"use client";
import { useState } from "react";
import { CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { day, fmt } from "@/lib/store";
import {
  type ReportRange,
  monthOptions,
  rollingRange,
  rangeLabel,
  rangeError,
  monthGrid,
  monthName,
  shiftMonth,
  monthEnd,
  pickDay,
} from "@/lib/report-dates";
import { Field, Modal } from "./ui";

type Props = { range: ReportRange; onChange: (range: ReportRange) => void };

export function ReportCalendar({ range, onChange, onClose }: Props & { onClose: () => void }) {
  const today = day();
  const [key, setKey] = useState(range.to.slice(0, 7));
  const [draft, setDraft] = useState(range);
  const error = rangeError(draft);
  const last = monthEnd(key);
  const until = last > today ? today : last;
  return (
    <Modal title="Custom date range" onClose={onClose}>
      <div className="rp-calendar">
        <div className="rp-dates">
          {(["from", "to"] as const).map((field) => (
            <Field key={field} label={field === "from" ? "From" : "To"}>
              <input
                type="date"
                value={draft[field]}
                max={today}
                onChange={(e) => {
                  const value = e.target.value;
                  setDraft({ ...draft, [field]: value });
                  if (value && value <= today && value >= "1000-01-01") setKey(value.slice(0, 7));
                }}
              />
            </Field>
          ))}
        </div>
        <div className="between rp-month">
          <button
            type="button"
            className="icon"
            aria-label="Previous month"
            disabled={key <= "1000-01"}
            onClick={() => setKey(shiftMonth(key, -1))}
          >
            <ChevronLeft />
          </button>
          <b aria-live="polite">{monthName(key)}</b>
          <button
            type="button"
            className="icon"
            aria-label="Next month"
            disabled={key >= today.slice(0, 7)}
            onClick={() => setKey(shiftMonth(key, 1))}
          >
            <ChevronRight />
          </button>
        </div>
        <div className="rp-grid" role="group" aria-label={monthName(key) + " dates"}>
          {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => (
            <span key={d}>{d}</span>
          ))}
          {monthGrid(key).map((iso) => {
            const active = draft.from === iso || draft.to === iso;
            const inside = draft.from && iso > draft.from && iso < draft.to;
            return (
              <button
                key={iso}
                type="button"
                disabled={iso > today || iso.length !== 10}
                aria-pressed={active}
                aria-label={fmt(iso)}
                aria-current={iso === today ? "date" : undefined}
                className={inside ? "inside" : iso.startsWith(key) ? "" : "outside"}
                onClick={() => {
                  setDraft(pickDay(draft, iso));
                  setKey(iso.slice(0, 7));
                }}
              >
                {Number(iso.slice(-2))}
              </button>
            );
          })}
        </div>
        <div className="between rp-calendar-note">
          <button
            type="button"
            className="link"
            onClick={() => setDraft({ from: key + "-01", to: until })}
          >
            Use this month
          </button>
          <span aria-live="polite">
            {draft.from && !draft.to
              ? "Choose an end date"
              : !error && draft.from === draft.to
                ? "1 day"
                : !error
                  ? Math.round((Date.parse(draft.to) - Date.parse(draft.from)) / 86400000) +
                    1 +
                    " days"
                  : ""}
          </span>
        </div>
        {error && (!draft.from || draft.to) && <p role="alert">{error}</p>}
        <div className="actions rp-foot">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn primary"
            disabled={!!error}
            onClick={() => {
              onChange(draft);
              onClose();
            }}
          >
            <Check />
            Apply dates
          </button>
        </div>
      </div>
    </Modal>
  );
}

export default function ReportPeriod({ range, onChange }: Props) {
  const [open, toggle] = useState(false);
  const selected = monthOptions.find(
    (m) => range.to === day() && range.from === rollingRange(m).from,
  );
  return (
    <div className="rp-period">
      <div className="rp-switch" role="group" aria-label="Reporting period">
        {monthOptions.map((m) => (
          <button
            type="button"
            aria-pressed={selected === m}
            key={m}
            onClick={() => onChange(rollingRange(m))}
          >
            {m} {m === 1 ? "month" : "months"}
          </button>
        ))}
        <button
          type="button"
          aria-pressed={!selected}
          aria-haspopup="dialog"
          onClick={() => toggle(true)}
        >
          Custom
        </button>
      </div>
      <button
        type="button"
        className="btn rp-date"
        aria-haspopup="dialog"
        onClick={() => toggle(true)}
      >
        <CalendarDays />
        {rangeLabel(range)}
        <ChevronDown />
      </button>
      {open && <ReportCalendar range={range} onChange={onChange} onClose={() => toggle(false)} />}
    </div>
  );
}
