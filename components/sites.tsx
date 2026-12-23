"use client";

import { useState } from "react";
import {
  MapPin,
  LayoutGrid,
  List,
  Map,
  Plus,
  ArrowRight,
  ArrowUpRight,
  ArrowDownWideNarrow,
  ChevronDown,
  ClipboardList,
} from "lucide-react";
import { useStore, Site, fmt } from "@/lib/store";
import { filterSites } from "@/lib/sites";
import { Card, PageHead, Grid, SiteArt, SiteName, SearchBox, Empty, go } from "./ui";
import SiteEditor from "./site-editor";
import { MapView } from "./site-map";
import { SiteDetail } from "./site-detail";

function ProjectProgress({ value }: { value: number }) {
  return (
    <span className="project-bar">
      <span className="track">
        <span style={{ width: value + "%" }} />
      </span>
      <b>{value}%</b>
    </span>
  );
}

const views = [
  ["Grid", LayoutGrid],
  ["List", List],
  ["Map", Map],
] as const;

function ProjectCard({ site, notices }: { site: Site; notices: number }) {
  const initials = site.lead
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();
  return (
    <button className="card project-card" onClick={() => go("/sites/" + site.id)}>
      <span className="project-cover">
        <SiteArt site={site} />
        <span>{site.ref}</span>
      </span>
      <span className="project-body">
        <span className="project-title">
          <strong>{site.name}</strong>
          <ArrowUpRight />
        </span>
        <span className="project-address">
          <MapPin />
          {site.city} · {site.postcode}
        </span>
        <span className="project-meter">
          Project progress
          <ProjectProgress value={site.progress} />
        </span>
      </span>
      <span className="project-foot">
        <span title={"Site manager · " + site.lead}>
          <i aria-hidden>{initials}</i>
          <span>{site.lead}</span>
        </span>
        <span>
          <ClipboardList />
          {notices} open {notices === 1 ? "notice" : "notices"}
        </span>
      </span>
    </button>
  );
}

export default function Sites({
  id,
  mode,
  record,
  action,
}: {
  id?: string;
  mode?: string;
  record?: string;
  action?: string;
}) {
  const { sites, notices, scope, patch } = useStore();
  const [tab, set] = useState(id === "archived" ? "Archived" : "Active"),
    [q, search] = useState(""),
    [order, sort] = useState("default"),
    [view, show] = useState(id === "map" ? "Map" : "Grid");
  const site = sites.find((s) => s.id === id);
  if (id === "new" || (site && (mode === "edit" || mode === "copy")))
    return <SiteEditor original={site} copy={mode === "copy"} />;
  if (site) return <SiteDetail site={site} mode={mode} record={record} action={action} />;
  const active = sites.filter((s) => !s.archived && (!scope || scope === s.id));
  const archived = sites.filter((s) => s.archived);
  const rows = filterSites(tab === "Active" ? active : archived, q, order);
  const openCount = (s: Site) => notices.filter((n) => n.site === s.id && n.status !== "Closed").length;
  return (
    <div className="site-directory">
      <PageHead title="Sites" info="Track project progress, site managers and open notices.">
        <button className="btn primary" onClick={() => go("/sites/new")}>
          <Plus /> Add site
        </button>
      </PageHead>
      <div className="directory-tools card">
        <div className="directory-tabs">
          {["Active", "Archived"].map((name) => (
            <button key={name} aria-pressed={tab === name} onClick={() => set(name)}>
              {name} <span>{name === "Active" ? active.length : archived.length}</span>
            </button>
          ))}
        </div>
        <SearchBox value={q} onChange={search} placeholder="Search sites…" />
        {view !== "List" && (
          <label className="project-sort period">
            <ArrowDownWideNarrow />
            <select aria-label="Sort sites by" value={order} onChange={(e) => sort(e.target.value)}>
              <option value="default">Sort by</option>
              <option value="name">Name A–Z</option>
              <option value="progress">Progress ↓</option>
              <option value="completion">End date ↑</option>
            </select>
            <ChevronDown />
          </label>
        )}
        <div className="choices" role="group" aria-label="Site views">
          {views.map(([name, Icon]) => (
            <button
              key={name}
              aria-label={name}
              title={name + " view"}
              aria-pressed={view === name}
              onClick={() => show(name)}
            >
              <Icon />
            </button>
          ))}
        </div>
      </div>
      {scope && tab === "Active" && (
        <button className="link" onClick={() => patch({ scope: "" })}>
          Show all sites <ArrowRight />
        </button>
      )}
      {!rows.length ? (
        <Card>
          <Empty text={q ? "No matching sites" : "No " + tab.toLowerCase() + " sites"}>
            {q && (
              <button className="link" onClick={() => search("")}>
                Clear search
              </button>
            )}
          </Empty>
        </Card>
      ) : view === "Map" ? (
        <MapView sites={rows} />
      ) : view === "Grid" ? (
        <div className="project-cards">
          {rows.map((s) => (
            <ProjectCard key={s.id} site={s} notices={openCount(s)} />
          ))}
        </div>
      ) : (
        <Card className="site-list">
          <Grid
            key={tab + q}
            rows={rows}
            open={(s) => go("/sites/" + s.id)}
            compactSort
            cols={[
              { name: "Site", value: (s) => s.name, render: (s) => <SiteName site={s} art /> },
              { name: "Project no.", value: (s) => s.ref },
              { name: "Manager", value: (s) => s.lead },
              {
                name: "Progress",
                value: (s) => s.progress,
                render: (s) => <ProjectProgress value={s.progress} />,
              },
              {
                name: "Open notices",
                value: openCount,
                render: (s) => {
                  const count = openCount(s);
                  return (
                    <>
                      {count}
                      <span className="mobile-notice-label">
                        {" "}
                        open {count === 1 ? "notice" : "notices"}
                      </span>
                    </>
                  );
                },
              },
              { name: "Completion", value: (s) => s.end, render: (s) => fmt(s.end) },
            ]}
          />
        </Card>
      )}
    </div>
  );
}
