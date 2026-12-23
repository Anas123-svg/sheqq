"use client";
import { useState } from "react";
import { CalendarPlus, CalendarClock, ArrowRight, PenLine } from "lucide-react";
import { useStore, day, fmt, getSite, update, nextId, inScope, Visit } from "@/lib/store";
import { Modal, Field, Card, SiteField, go, toast, Empty, Badge } from "./ui";

export default function Schedule({ summary = false, siteId }: { summary?: boolean; siteId?: string }) {
  const db = useStore();
  const [editing, edit] = useState<Visit | null>(null);
  const included = (id: string) => (siteId ? id === siteId : inScope(db, id));
  const first = db.sites.find((s) => included(s.id));
  const base = siteId ? "/sites/" + siteId : "";
  const visits = db.visits
    .filter((v) => included(v.site) && !v.cancelled)
    .sort((a, b) => a.date.localeCompare(b.date));
  function save(visit: Visit) {
    const message = visit.cancelled
      ? "Visit cancelled"
      : db.visits.some((v) => v.id === visit.id)
        ? "Visit updated"
        : "Inspection scheduled";
    db.patch(
      {
        visits: update(db.visits, visit),
        scope: !siteId && db.scope && db.scope !== visit.site ? "" : db.scope,
      },
      {
        text: message,
        site: visit.site,
        path: siteId ? base + "/inspections" : "/inspections/schedule",
      },
    );
    edit(null);
    toast(message);
  }
  return (
    <Card
      title="Upcoming inspections"
      className={summary ? undefined : "inspectionagenda"}
      extra={
        summary ? (
          <button className="link" onClick={() => go("/inspections/schedule")}>
            Schedule <ArrowRight />
          </button>
        ) : (
          <button
            className="btn"
            disabled={!first}
            onClick={() =>
              first &&
              edit({
                site: first.id,
                id: nextId("VIS", [
                  ...db.visits,
                  ...db.checks.flatMap((c) => (c.visit ? [{ id: c.visit }] : [])),
                ]),
                date: day(1),
                by: db.profile.name,
                cancelled: false,
              })
            }
          >
            <CalendarPlus />
            Schedule visit
          </button>
        )
      }
    >
      {!visits.length && <Empty text="No upcoming inspections" />}
      {visits.slice(0, summary ? 4 : visits.length).map((v) => {
        const draft = db.checks.find((c) => c.visit === v.id && c.draft);
        const site = getSite(v.site);
        const date = new Date(v.date + "T12:00:00");
        return (
          <div key={v.id} className="needrow visit">
            {summary ? (
              <span className="tile blue">
                <CalendarClock />
              </span>
            ) : (
              <time className="agendadate" dateTime={v.date}>
                {date.toLocaleDateString("en-GB", { month: "short" })}
                <strong>{date.getDate()}</strong>
              </time>
            )}
            <div className="growtxt">
              <b>{site.name}</b>
              <small>
                {summary
                  ? fmt(v.date)
                  : date.toLocaleDateString("en-GB", {
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}{" "}
                · {v.by}
              </small>
            </div>
            {!summary && (
              <span className="agendacity dim">
                {site.city} · {site.ref}
              </span>
            )}
            {v.date < day() && <Badge>Overdue</Badge>}
            <div className="actions">
              {!summary && !draft && (
                <button
                  className="icon"
                  aria-label={"Edit visit at " + site.name}
                  onClick={() => edit(v)}
                >
                  <PenLine />
                </button>
              )}
              <button
                className={summary ? "link" : "btn"}
                onClick={() =>
                  go(base + (draft ? "/inspections/" + draft.id + "/edit" : "/inspections/new/" + v.id))
                }
              >
                {draft ? "Resume" : "Start"} <ArrowRight />
              </button>
            </div>
          </div>
        );
      })}
      {editing && (
        <Modal
          title={
            db.visits.some((v) => v.id === editing.id)
              ? "Edit scheduled visit"
              : "Schedule an inspection"
          }
          onClose={() => edit(null)}
        >
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              save(editing);
            }}
          >
            <SiteField
              disabled={!!siteId}
              value={editing.site}
              onChange={(site) => edit({ ...editing, site })}
            />
            <Field label="Visit date">
              <input
                required
                type="date"
                min={day()}
                value={editing.date}
                onChange={(e) => edit({ ...editing, date: e.target.value })}
              />
            </Field>
            <Field label="Inspector">
              <input
                required
                value={editing.by}
                onChange={(e) => edit({ ...editing, by: e.target.value })}
              />
            </Field>
            <div className="actions">
              <button className="btn primary">Save visit</button>
              {db.visits.some((v) => v.id === editing.id) && (
                <button
                  className="btn danger"
                  type="button"
                  onClick={() => save({ ...editing, cancelled: true })}
                >
                  Cancel visit
                </button>
              )}
            </div>
          </form>
        </Modal>
      )}
    </Card>
  );
}
