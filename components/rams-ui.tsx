import {
  ClipboardList,
  HardHat,
  ListChecks,
  ShieldAlert,
  Siren,
  FileText,
  CircleCheck,
  Clock3,
  PenLine,
} from "lucide-react";
import { type Rams, type Site, fmt } from "@/lib/store";
import { sections, documentRows, categoryOf, type Version } from "@/lib/rams";
import { PDF, SiteName, Badge, go } from "./ui";
import { SignaturePreview } from "./signature-pad";

export const sectionIcons = {
  scope: ClipboardList,
  risks: ShieldAlert,
  method: ListChecks,
  ppe: HardHat,
  emergency: Siren,
};
export function RamsStatus({ status }: { status: Rams["status"] }) {
  const [Icon, tone] =
    status === "Approved"
      ? [CircleCheck, "green"]
      : status === "In review"
        ? [Clock3, "amber"]
        : [PenLine, "blue"];
  return (
    <span className={"insstatus rm-status " + tone}>
      <Icon />
      {status}
    </span>
  );
}

export function RamsPdf({ doc, site }: { doc: Version; site: Site }) {
  return (
    <PDF
      label="Download PDF"
      title={doc.title + " · " + doc.id + " v" + doc.version}
      rows={documentRows(doc, site)}
      signatures={doc.signInk?.length ? { "Reviewed by": doc.signInk } : undefined}
    />
  );
}

export function DocumentBody({
  doc,
  site,
  link = false,
}: {
  doc: Version;
  site: Site;
  link?: boolean;
}) {
  const project = <SiteName site={site} art />;
  return (
    <article className="card rm-paper">
      <div className="rm-cover">
        <div className="between">
          <span className="rm-ref">
            <FileText />
            {doc.id} · v{doc.version}
          </span>
          <RamsStatus status={doc.status} />
        </div>
        <h2>{doc.title || "Untitled RAMS"}</h2>
        <div className="rm-byline">
          {categoryOf(doc)} <span>·</span> {doc.by} <span>·</span> {fmt(doc.date)}
        </div>
      </div>
      <div className="rm-project">
        {link ? <button onClick={() => go("/sites/" + doc.site)}>{project}</button> : project}
        <div>
          <small>Contractor</small>
          {doc.contractor || "Unassigned"}
        </div>
      </div>
      {sections.map(([key, label], i) => {
        const Icon = sectionIcons[key];
        return (
          <section key={key} className="rm-section" id={"rm-" + key} tabIndex={-1}>
            <h3>
              <span className="tile blue">
                <Icon />
              </span>
              {label}
              <span className="rm-num">0{i + 1}</span>
            </h3>
            {doc[key].trim() ? <p>{doc[key]}</p> : <Badge>Pending</Badge>}
          </section>
        );
      })}
      {doc.sign && (
        <div className="rm-signed">
          <span className="tile green">
            <CircleCheck />
          </span>
          <div>
            <small>Demo approval · {fmt(doc.date)}</small>
            <b>{doc.sign}</b>
          </div>
          {!!doc.signInk?.length && <SignaturePreview role="Reviewer" strokes={doc.signInk} />}
        </div>
      )}
    </article>
  );
}

export function DemoNote() {
  return (
    <p className="rm-note">
      <ShieldAlert />
      Demo only. All RAMS require competent review before site use.
    </p>
  );
}

export function jump(id: string) {
  const element = document.getElementById("rm-" + id);
  element?.focus({ preventScroll: true });
  element?.scrollIntoView({ block: "start" });
}
