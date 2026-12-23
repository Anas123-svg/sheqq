"use client";

import { type Rams as Document, useStore, inScope, nextId, update } from "@/lib/store";
import { revision, startDocument } from "@/lib/rams";
import { Empty, go, toast } from "./ui";
import RamsRegister from "./rams-register";
import RamsDetail from "./rams-detail";
import RamsEditor from "./rams-editor";

export default function Rams({
  id,
  mode,
  siteId,
}: {
  id?: string;
  mode?: string;
  siteId?: string;
}) {
  const db = useStore();
  if (!id)
    return <RamsRegister documents={db.rams} sites={db.sites.filter((s) => inScope(db, s.id))} />;
  const base = siteId ? "/sites/" + siteId + "/rams" : "/rams";
  const existing = db.rams.find((d) => d.id === id && (!siteId || d.site === siteId));
  const site =
    id === "new"
      ? (db.sites.find((s) => !s.archived && s.id === (siteId || db.scope)) ??
        db.sites.find((s) => !siteId && !s.archived))
      : db.sites.find((s) => s.id === existing?.site);
  if (!site || (!existing && id !== "new")) {
    const needsSite = id === "new";
    return (
      <Empty
        text={needsSite ? "Add or restore a site before creating RAMS" : "Document unavailable"}
      >
        <button className="btn" onClick={() => go(needsSite ? "/sites" : base)}>
          {needsSite ? "View sites" : "Back to RAMS"}
        </button>
      </Empty>
    );
  }
  function save(record: Document) {
    const path = base + "/" + record.id;
    db.patch(
      {
        rams: update(db.rams, record),
        scope: !siteId && db.scope && db.scope !== record.site ? "" : db.scope,
      },
      { text: "RAMS " + record.status.toLowerCase() + " · " + record.id, site: record.site, path },
    );
    go(path);
    toast("RAMS saved · " + record.status);
  }
  if (existing && (site.archived || (mode !== "edit" && mode !== "copy"))) {
    return <RamsDetail doc={existing} base={base} site={site} save={save} />;
  }
  const template = mode?.startsWith("template") ? Number(mode.slice(8)) : undefined;
  const initial =
    existing && mode === "edit"
      ? revision(existing)
      : startDocument(nextId("RAM", db.rams), site, db.profile.name, template, existing);
  return (
    <RamsEditor
      initial={initial}
      mode={mode}
      locked={!!siteId}
      back={existing ? base + "/" + existing.id : base}
      save={save}
    />
  );
}
