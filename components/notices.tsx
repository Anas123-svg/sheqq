"use client";

import { useSearchParams } from "next/navigation";
import { type Notice, useStore, inScope, nextId, update } from "@/lib/store";
import { noticeViews, newNotice } from "@/lib/notices";
import { Empty, go, toast } from "./ui";
import NoticeEditor from "./notice-editor";
import NoticeDetail from "./notice-detail";
import NoticeRegister from "./notice-register";

export default function Notices({
  id = "",
  mode,
  siteId,
}: {
  id?: string;
  mode?: string;
  siteId?: string;
}) {
  const db = useStore();
  const params = useSearchParams();
  const base = siteId ? "/sites/" + siteId : "";
  const path = base + "/notices";
  if (!siteId && noticeViews.some(([key]) => key === id)) {
    return (
      <NoticeRegister
        view={id}
        sites={db.sites.filter((s) => inScope(db, s.id))}
        notices={db.notices.filter((n) => inScope(db, n.site))}
      />
    );
  }
  const existing = db.notices.find((n) => n.id === id && (!siteId || n.site === siteId));
  const create = id === "new";
  const linkId = create ? mode : existing?.linked;
  const source = linkId
    ? db.checks.find(
        (c) =>
          c.id === linkId &&
          !c.draft &&
          (!siteId || siteId === c.site) &&
          (!existing || existing.site === c.site),
      )
    : undefined;
  const site = create
    ? (db.sites.find((s) => !s.archived && s.id === (siteId || source?.site || db.scope)) ??
      db.sites.find((s) => !s.archived && !siteId && !source))
    : db.sites.find((s) => s.id === existing?.site);
  const from = params.get("from");
  const view = !siteId && noticeViews.some(([key]) => key === from) ? from : "";
  const list = view ? path + "/" + view : path;
  const query = view ? "?from=" + view : "";
  if ((!create && !existing) || !site || (create && linkId && !source)) {
    const needsSite = create && !site && !linkId;
    return (
      <Empty
        text={
          needsSite
            ? "Add or restore a site to raise a notice"
            : "Notice or linked record unavailable"
        }
      >
        <button className="btn" onClick={() => go(needsSite ? "/sites" : list)}>
          {needsSite ? "View sites" : "Back to notices"}
        </button>
      </Empty>
    );
  }
  const record =
    existing ||
    newNotice(nextId("NC", db.notices), site, db.profile.name, source, Number(params.get("check")));
  const detail = path + "/" + record.id;
  const edit = create || (mode === "edit" && record.status !== "Closed");
  function save(row: Notice) {
    const message = row.history?.[0]?.text ?? "Notice updated";
    db.patch(
      {
        notices: update(db.notices, row),
        scope: !siteId && db.scope && row.site !== db.scope ? "" : db.scope,
      },
      { site: row.site, text: message + " · " + row.id, path: detail },
    );
    if (edit || mode === "edit") go(detail + query);
    toast(message);
  }
  if (edit)
    return (
      <NoticeEditor
        initial={record}
        isNew={create}
        fixedSite={!!siteId || !!source || !!record.linked}
        back={!create ? detail + query : source ? base + "/" + source.kind + "/" + source.id : list}
        save={save}
      />
    );
  return (
    <NoticeDetail
      record={record}
      site={site}
      base={base}
      source={source}
      back={list}
      edit={detail + "/edit" + query}
      save={save}
    />
  );
}
