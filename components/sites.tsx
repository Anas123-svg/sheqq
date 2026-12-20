"use client";
import { useState, useEffect, useRef } from "react";
import {
  MapPin,
  LayoutGrid,
  List,
  Map,
  Plus,
  PenLine,
  Copy,
  Archive,
  ArchiveRestore,
  ArrowRight,
  ChevronRight,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useStore, Site, day, fmt, update, average, pct } from "@/lib/store";
import { modules, Kind, result } from "@/lib/checklists";
import {
  Card,
  Badge,
  Bar,
  Data,
  ImageInput,
  PageHead,
  Grid,
  SiteArt,
  SiteName,
  SearchBox,
  Tabs,
  Field,
  Modal,
  Empty,
  go,
  toast,
} from "./ui";

export function MapView({ sites, compact = false }: { sites: Site[]; compact?: boolean }) {
  const pins = sites.map((s) => [s.id, s.lat, s.lng, s.name].join("|")).join(";");
  const mapref = useRef<HTMLDivElement>(null);
  const [error, flag] = useState(false);
  useEffect(() => {
    let removed = false,
      observer: ResizeObserver | undefined,
      map: import("leaflet").Map | undefined;
    import("leaflet").then((L) => {
      if (!mapref.current || removed) return;
      map = L.map(mapref.current, { scrollWheelZoom: false });
      const coords: [number, number][] = [];
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution:
          '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      })
        .on("tileerror", () => flag(true))
        .addTo(map);
      sites.forEach((s) => {
        if (s.lat == null || s.lng == null) return;
        const pos: [number, number] = [s.lat, s.lng];
        coords.push(pos);
        const label = document.createElement("span");
        label.textContent = s.name;
        L.circleMarker(pos, {
          radius: 9,
          weight: 3,
          color: "#fff",
          fillColor: "var(--brand)",
          fillOpacity: 1,
        })
          .bindTooltip(label, { permanent: sites.length < 4, direction: "top" })
          .on("click", () => go("/sites/" + s.id))
          .addTo(map!);
      });
      const fitSites = () => map?.fitBounds(coords, { padding: [40, 40], maxZoom: 14, animate: false });
      if (coords.length) fitSites();
      else map.setView([52, -1], 6);
      // The dashboard map shares a row with a paginated table, so it can
      // change size without a window resize.
      observer = new ResizeObserver(() => {
        if (!map || removed) return;
        map.invalidateSize({ animate: false });
        if (compact && coords.length && !map.getBounds().contains(L.latLngBounds(coords))) fitSites();
      });
      observer.observe(mapref.current);
    });
    return () => {
      removed = true;
      observer?.disconnect();
      map?.remove();
    };
  }, [pins, compact]);
  if (compact)
    return (
      <>
        <div className="mapview smallmap" ref={mapref} />
        {error && <p className="pad">Map tiles unavailable. Open Sites to browse the directory.</p>}
      </>
    );
  return (
    <Card title="Site locations">
      <div className="mapview" ref={mapref} />
      {error && <p className="pad">Map tiles are unavailable. Use the site directory below.</p>}
      {sites.map((s) => (
        <button key={s.id} className="needrow" onClick={() => go("/sites/" + s.id)}>
          <MapPin />
          <b>{s.name}</b>
          {s.city}
          {s.lat == null ? " · No pin" : ""}
          <ChevronRight />
        </button>
      ))}
    </Card>
  );
}
const required = z.string().trim().min(1, "Required");
const schema = z
  .object({
    name: required,
    ref: required,
    address: required,
    city: required,
    postcode: required,
    lead: required,
    team: z.string(),
    progress: z.number().min(0).max(100),
    start: required,
    end: required,
    lat: z.string(),
    lng: z.string(),
  })
  .refine((v) => v.end >= v.start, { path: ["end"], message: "Choose a date after the start date." });
function Editor({ original, copy = false }: { original?: Site; copy?: boolean }) {
  const { sites, patch } = useStore();
  const id = original && !copy ? original.id : "S" + (100 + sites.length);
  const [photo, set] = useState(original?.photo || "");
  const {
    register,
    handleSubmit,
    formState: { errors },
    setError,
  } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      ref: "PRJ-" + (2401 + sites.length),
      start: day(),
      end: day(180),
      progress: 0,
      ...original,
      ...(copy
        ? { ref: "PRJ-" + (2401 + sites.length), name: original?.name + " (copy)", progress: 0 }
        : {}),
      lat: String(original?.lat ?? ""),
      lng: String(original?.lng ?? ""),
    },
  });
  const save = handleSubmit((values) => {
    if (sites.some((s) => s.ref.toLowerCase() === values.ref.toLowerCase() && s.id !== id)) {
      setError("ref", { message: "Use a unique project number." });
      return;
    }
    if (!!values.lat !== !!values.lng || Math.abs(+values.lat) > 90 || Math.abs(+values.lng) > 180) {
      setError("lat", { message: "Provide valid latitude and longitude together or leave both blank." });
      return;
    }
    const site: Site = {
      ...values,
      id,
      photo,
      archived: !copy && !!original?.archived,
      art: original?.art ?? sites.length % 5,
      lat: values.lat ? +values.lat : undefined,
      lng: values.lng ? +values.lng : undefined,
    };
    patch(
      { sites: update(sites, site), scope: "" },
      { site: id, text: original && !copy ? "Site updated" : "Site created", path: "/sites/" + id },
    );
    go("/sites/" + id);
    toast("Site saved");
  });
  function input(k: keyof z.infer<typeof schema>, label: string, type = "text") {
    return (
      <Field label={label}>
        <input
          type={type}
          step={type === "number" ? "any" : undefined}
          {...register(k, { valueAsNumber: k === "progress" })}
        />
        {errors[k] && (
          <small role="alert" className="late">
            {errors[k]?.message}
          </small>
        )}
      </Field>
    );
  }
  return (
    <form className="stack" onSubmit={save}>
      <PageHead
        title={copy ? "Duplicate site" : original ? "Edit site" : "Add site"}
        back={original ? "/sites/" + original.id : "/sites"}
      />
      <Card className="padded" title="Project details">
        <div className="formgrid">
          <div className="full">
            <ImageInput label="Upload site photo" value={photo} set={set} />
          </div>
          {input("name", "Site name")}
          {input("ref", "Project number")}
          {input("lead", "Site manager")}
          {input("team", "Assigned personnel")}
          {input("start", "Start date", "date")}
          {input("end", "Completion date", "date")}
          {input("progress", "Progress (%)", "number")}
        </div>
      </Card>
      <Card className="padded" title="Location">
        <div className="formgrid">
          {input("address", "Street address")}
          {input("city", "Town or city")}
          {input("postcode", "Postcode")}
          {input("lat", "Latitude (optional)", "number")}
          {input("lng", "Longitude (optional)", "number")}
        </div>
      </Card>
      <div className="formfoot">
        <button className="btn primary">Save site</button>
      </div>
    </form>
  );
}
function Detail({ site: s }: { site: Site }) {
  const db = useStore();
  const [tab, set] = useState("Overview"),
    [ask, toggle] = useState(false);
  const path = "/sites/" + s.id,
    checks = db.checks.filter((c) => c.site === s.id),
    notices = db.notices.filter((n) => n.site === s.id);
  const archive = s.archived ? "Restore" : "Archive";
  const sections: Record<string, Kind> = {
    Inspections: "inspections",
    Observations: "observations",
    "Site setup": "setup",
  };
  const module = sections[tab] || (tab === "Notices" ? "notices" : "rams");
  const rows =
    tab === "Notices"
      ? notices.map((n) => [n.id, n.title, n.status])
      : tab === "RAMS"
        ? db.rams.filter((r) => r.site === s.id).map((r) => [r.id, r.title, r.status])
        : checks
            .filter((c) => c.kind === module)
            .map((c) => [
              c.id,
              fmt(c.date) + " · " + c.by + " · " + pct(result(c.answers)),
              c.draft ? "Draft" : "Completed",
            ]);
  function open(to: string) {
    db.patch({ scope: s.id });
    go(to);
  }
  return (
    <>
      <PageHead
        title={s.name}
        info={s.ref + " · " + s.city + " · " + (s.archived ? "Archived" : "Active")}
        back="/sites"
      >
        <button className="btn" onClick={() => toggle(true)}>
          {s.archived ? <ArchiveRestore /> : <Archive />}
          {archive}
        </button>
        <button className="btn" onClick={() => go(path + "/copy")}>
          <Copy />
          Duplicate
        </button>
        <button className="btn primary" onClick={() => go(path + "/edit")}>
          <PenLine />
          Edit site
        </button>
      </PageHead>
      <Tabs
        items={["Overview", ...Object.keys(sections), "Notices", "RAMS", "Reports"]}
        value={tab}
        set={(val) => (val === "Reports" ? open("/reports") : set(val))}
      />
      {tab === "Overview" ? (
        <>
          <Card className="sitehero">
            <SiteArt site={s} />
            <div className="pad">
              <Data
                rows={[
                  ["Site manager", s.lead],
                  ["Personnel", s.team],
                  ["Address", s.address + ", " + s.city + " " + s.postcode],
                  ["Project dates", fmt(s.start) + " – " + fmt(s.end)],
                  ["Compliance", pct(average(checks))],
                  ["Project progress", <Bar key="progress" value={s.progress} />],
                ]}
              />
            </div>
          </Card>
          <div className="dashgrid">
            <Card title="Recent inspections">
              {checks.slice(0, 5).map((c) => (
                <button className="needrow" key={c.id} onClick={() => go("/" + c.kind + "/" + c.id)}>
                  <span className="growtxt">
                    <b>
                      {modules[c.kind].name} · {c.id}
                    </b>
                    <small>{fmt(c.date)}</small>
                  </span>
                  <Badge>{c.draft ? "Draft" : "Completed"}</Badge>
                  <ChevronRight />
                </button>
              ))}
              {!checks.length && <Empty />}
            </Card>
            <Card title="Corrective actions">
              {notices.map((n) => (
                <button className="needrow" key={n.id} onClick={() => go("/notices/" + n.id)}>
                  <span className="growtxt">{n.title}</span>
                  <Badge>{n.status}</Badge>
                </button>
              ))}
              {!notices.length && <Empty text="No actions" />}
            </Card>
          </div>
        </>
      ) : (
        <Card
          title={tab}
          extra={
            !s.archived && (
              <button className="btn primary" onClick={() => open("/" + module + "/new")}>
                <Plus />
                New record
              </button>
            )
          }
        >
          {rows.map(([id, label, status]) => (
            <button className="needrow" key={id} onClick={() => go("/" + module + "/" + id)}>
              <b>{id}</b>
              <span className="growtxt">{label}</span>
              <Badge>{status}</Badge>
              <ChevronRight />
            </button>
          ))}
          {!rows.length && <Empty />}
        </Card>
      )}
      {ask && (
        <Modal title={archive + " " + s.name + "?"} onClose={() => toggle(false)}>
          <p>
            All linked records will be kept.{" "}
            {s.archived
              ? "The site will return to active projects."
              : "Archived sites are excluded from the active dashboard."}
          </p>
          <button
            className="btn primary mt-4"
            onClick={() => {
              db.patch({ sites: update(db.sites, { ...s, archived: !s.archived }), scope: "" });
              toggle(false);
              go("/sites");
              toast(archive + "d site");
            }}
          >
            {archive} site
          </button>
        </Modal>
      )}
    </>
  );
}
export default function Sites({ id, mode }: { id?: string; mode?: string }) {
  const { sites, scope, patch } = useStore();
  const [tab, set] = useState("Active"),
    [q, search] = useState(""),
    [view, show] = useState(id === "map" ? "Map" : "Grid");
  const site = sites.find((s) => s.id === id);
  if (id === "new" || (site && (mode === "edit" || mode === "copy")))
    return <Editor original={site} copy={mode === "copy"} />;
  if (site) return <Detail site={site} />;
  const rows = sites.filter(
    (s) =>
      (tab === "Archived") === s.archived &&
      (!scope || scope === s.id || tab === "Archived") &&
      [s.name, s.ref, s.lead, s.city].join(" ").toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <>
      <PageHead title="Sites" info="Manage project details, teams and progress.">
        <button className="btn primary" onClick={() => go("/sites/new")}>
          <Plus />
          Add site
        </button>
      </PageHead>
      <div className="between">
        <Tabs items={["Active", "Archived"]} value={tab} set={set} />
        <div className="actions">
          <SearchBox value={q} onChange={search} placeholder="Search sites…" />
          <div className="choices">
            {[LayoutGrid, List, Map].map((Icon, i) => {
              const name = ["Grid", "List", "Map"][i];
              return (
                <button
                  key={name}
                  aria-label={name}
                  aria-pressed={view === name}
                  onClick={() => show(name)}
                >
                  <Icon />
                </button>
              );
            })}
          </div>
        </div>
      </div>
      {scope && (
        <button className="link" onClick={() => patch({ scope: "" })}>
          Show all sites <ArrowRight />
        </button>
      )}
      {!rows.length ? (
        <Empty />
      ) : view === "Map" ? (
        <MapView sites={rows} />
      ) : view === "Grid" ? (
        <div className="sitecards">
          {rows.map((s) => (
            <button className="sitecard card" key={s.id} onClick={() => go("/sites/" + s.id)}>
              <SiteArt site={s} />
              <div className="pad stack">
                <div className="between">
                  <small>{s.ref}</small>
                  <Badge>{s.archived ? "Archived" : "Active"}</Badge>
                </div>
                <div>
                  <h2>{s.name}</h2>
                  <p>
                    {s.city} · {s.lead}
                  </p>
                </div>
                <div>
                  <small>Project progress</small>
                  <Bar value={s.progress} />
                </div>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <Card>
          <Grid
            rows={rows}
            open={(s) => go("/sites/" + s.id)}
            cols={[
              { name: "Site", value: (s) => s.name, render: (s) => <SiteName site={s} art /> },
              { name: "Project no.", value: (s) => s.ref },
              { name: "Manager", value: (s) => s.lead },
              { name: "Progress", value: (s) => s.progress, render: (s) => <Bar value={s.progress} /> },
              { name: "Completion", value: (s) => s.end, render: (s) => fmt(s.end) },
            ]}
          />
        </Card>
      )}
    </>
  );
}
