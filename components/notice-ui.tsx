import { useEffect, useState } from "react";
import {
  Ban,
  CircleDashed,
  CircleCheck,
  Clock3,
  ClipboardCheck,
  TriangleAlert,
} from "lucide-react";
import { type Notice, day, fmt, overdue } from "@/lib/store";
import { dueLabel } from "@/lib/notices";
import { Modal } from "./ui";

const statuses = {
  Open: [CircleDashed, "blue"],
  "In progress": [Clock3, "amber"],
  "In review": [ClipboardCheck, "purple"],
  Closed: [CircleCheck, "green"],
} as const;

export function NoticeStatus({ status }: { status: Notice["status"] }) {
  const [Icon, tone] = statuses[status];
  return (
    <span className={"insstatus nc-status " + tone}>
      <Icon />
      {status}
    </span>
  );
}

export function NoticeType({ type }: { type: Notice["type"] }) {
  const ban = type === "Prohibition";
  return (
    <span className={"insstatus nc-type " + (ban ? "red" : "amber")}>
      {ban ? <Ban /> : <TriangleAlert />}
      {type}
    </span>
  );
}

export function NoticeTitle({ n }: { n: Notice }) {
  const ban = n.type === "Prohibition";
  return (
    <span className="notice-name">
      <span className={"tile " + (ban ? "red" : "amber")}>{ban ? <Ban /> : <TriangleAlert />}</span>
      <span>
        <b>{n.title}</b>
        <small>
          {n.id} · {n.type}
        </small>
      </span>
    </span>
  );
}

export function Deadline({ n }: { n: Notice }) {
  const tone = overdue(n)
    ? "red"
    : n.status === "Closed"
      ? "green"
      : n.due === day()
        ? "amber"
        : "muted";
  return (
    <span className={"nc-deadline " + tone}>
      <time dateTime={n.due}>{fmt(n.due)}</time>
      <small>{dueLabel(n)}</small>
    </span>
  );
}

export function useDiscardChanges(dirty: boolean) {
  const [pending, setPending] = useState<null | (() => void)>(null);
  useEffect(() => {
    if (!dirty) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const leave = (next: () => void) => (dirty ? setPending(() => next) : next());
  const dialog = pending && (
    <Modal title="Discard changes?" onClose={() => setPending(null)}>
      <p>Unsaved changes to this notice will be lost.</p>
      <div className="actions mt-5 justify-end">
        <button type="button" className="btn" onClick={() => setPending(null)}>
          Keep editing
        </button>
        <button
          type="button"
          className="btn primary"
          onClick={() => {
            setPending(null);
            pending();
          }}
        >
          Discard changes
        </button>
      </div>
    </Modal>
  );
  return { leave, dialog };
}
