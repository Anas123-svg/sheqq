"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  Building2,
  ShieldCheck,
  ChartNoAxesCombined,
  Files,
  GraduationCap,
  Leaf,
  BadgeCheck,
  Settings,
  ChevronDown,
  Search,
  Bell,
  Sun,
  Moon,
  Menu,
  MapPin,
  PanelLeft,
  LockKeyhole,
  CircleHelp,
  Sparkles,
  Check,
  ChevronRight,
  TriangleAlert,
  Plus,
  ClipboardCheck,
  Eye,
  ClipboardList,
  ArrowUpRight,
} from "lucide-react";
import { useStore, inScope, getSite, overdue, fmt } from "@/lib/store";
import { modules, Kind } from "@/lib/checklists";
import { go, Modal, Empty, SearchBox, toast, Card, PageHead, Field, Badge } from "./ui";
import { Dashboard } from "./dashboard";
import Sites from "./sites";
import Checks from "./checks";
import Notices from "./notices";
import Reports from "./reports";
import Rams from "./rams";

const soon = {
  training: [
    "Training",
    GraduationCap,
    "Plan inductions, follow course completion and track certificate renewals.",
  ],
  sustainability: [
    "Sustainability",
    Leaf,
    "Track environmental observations, site waste and sustainability targets.",
  ],
  quality: ["Quality", BadgeCheck, "Manage quality inspections, defects and handover records."],
} as const;
const hs = [
  ["inspections", "Inspections"],
  ["observations", "Observations"],
  ["notices", "Non-compliance"],
];
const createLinks: [string, string, typeof Plus][] = [
  ["sites", "Add site", Building2],
  ["inspections", "New inspection", ClipboardCheck],
  ["observations", "New observation", Eye],
  ["setup", "Site setup check", ClipboardList],
  ["notices", "Raise notice", TriangleAlert],
  ["rams", "Create RAMS", Files],
];
export function CreateButton() {
  const [open, set] = useState(false);
  return (
    <>
      <button className="btn primary" onClick={() => set(true)}>
        <Plus />
        Quick create
        <ChevronDown />
      </button>
      {open && (
        <Modal title="Quick create" onClose={() => set(false)}>
          <div className="dialoglist">
            {createLinks.map(([p, label, Icon]) => (
              <button
                key={p}
                onClick={() => {
                  set(false);
                  go("/" + p + "/new");
                }}
              >
                <Icon />
                {label}
                <ChevronRight />
              </button>
            ))}
          </div>
        </Modal>
      )}
    </>
  );
}
function Content({ parts: p }: { parts: string[] }) {
  const [section, id, mode] = p;
  if (!section) return <Dashboard quickCreate={<CreateButton />} />;
  if (section === "sites") return <Sites id={id} mode={mode} record={p[3]} action={p[4]} />;
  if (Object.hasOwn(modules, section)) return <Checks kind={section as Kind} id={id} mode={mode} />;
  if (section === "notices") return <Notices id={id} mode={mode} />;
  if (section === "reports")
    return <Reports siteId={id && getSite(id)?.id} initialDays={Number(mode)} />;
  if (section === "rams") return <Rams id={id} mode={mode} />;
  if (section === "settings") return <Preferences />;
  if (Object.hasOwn(soon, section)) {
    const [name, Icon, desc] = soon[section as keyof typeof soon];
    return (
      <Card className="coming">
        <div className="heroIcon">
          <Icon />
        </div>
        <Badge tone="pink">Coming soon</Badge>
        <h1>{name}</h1>
        <p>{desc}</p>
        <button className="btn" onClick={() => go("/")}>
          Return to dashboard
        </button>
      </Card>
    );
  }
  return (
    <Empty text="Page not found">
      <button className="btn" onClick={() => go("/")}>
        Go to dashboard
      </button>
    </Empty>
  );
}
function Preferences() {
  const { profile, patch, dark, reset } = useStore();
  const [data, set] = useState(profile),
    [confirm, ask] = useState(false);
  return (
    <>
      <PageHead title="Settings" info="Profile, appearance and local demo preferences" />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          patch({ profile: data });
          toast("Profile updated");
        }}
      >
        <Card title="Profile" className="padded">
          <div className="formgrid">
            {(["name", "email", "role", "company"] as const).map((k, i) => (
              <Field key={k} label={["Full name", "Email", "Role", "Company"][i]}>
                <input
                  required
                  type={k === "email" ? "email" : "text"}
                  value={data[k]}
                  onChange={(e) => set({ ...data, [k]: e.target.value })}
                />
              </Field>
            ))}
          </div>
          <button className="btn primary mt-5">Save changes</button>
        </Card>
      </form>
      <Card className="padded" title="Appearance">
        <button className="btn" onClick={() => patch({ dark: !dark })}>
          {dark ? <Sun /> : <Moon />}Switch to {dark ? "light" : "dark"} mode
        </button>
      </Card>
      <Card title="Demo workspace" className="padded">
        <p>
          Records are saved in this browser. Use fictional data only. Reset restores the sample projects
          and removes your local changes.
        </p>
        <button className="btn danger mt-4" onClick={() => ask(true)}>
          Reset demo data
        </button>
      </Card>
      {confirm && (
        <Modal title="Reset all demo records?" onClose={() => ask(false)}>
          <p>This clears local edits, uploads and preferences for this workspace.</p>
          <div className="actions mt-4">
            <button className="btn" onClick={() => ask(false)}>
              Cancel
            </button>
            <button
              className="btn danger"
              onClick={() => {
                reset();
                set(useStore.getState().profile);
                ask(false);
                toast("Demo restored");
              }}
            >
              Reset demo
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
function Shell({ path }: { path: string }) {
  const db = useStore(),
    { sites, profile, scope, patch, dark } = db;
  const section = path.split("/")[1],
    inside = hs.some(([id]) => id === section);
  const [dialog, set] = useState(""),
    [q, query] = useState(""),
    [expand, toggle] = useState(true),
    [compact, collapse] = useState(false),
    [mobile, show] = useState(false);
  const [message, notify] = useState("");
  function close() {
    set("");
    query("");
    show(false);
  }
  function navigate(url: string) {
    close();
    go(url);
  }
  useEffect(() => {
    close();
    if (inside) toggle(true);
  }, [path]);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    function event(e: Event) {
      notify((e as CustomEvent).detail);
      clearTimeout(t);
      t = setTimeout(() => notify(""), 3200);
    }
    function keys(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        set("Search");
      }
      if (e.key === "Escape") show(false);
    }
    addEventListener("sheq-toast", event);
    addEventListener("keydown", keys);
    return () => {
      clearTimeout(t);
      removeEventListener("sheq-toast", event);
      removeEventListener("keydown", keys);
    };
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);
  const warnings = db.notices.filter((n) => inScope(db, n.site) && overdue(n));
  const unread = warnings.filter((n) => !db.read.includes(n.id));
  const current = sites.find((s) => s.id === scope);
  const nav = (id: string, label: string, Icon: typeof Menu, extra?: React.ReactNode) => (
    <button
      key={id}
      title={label}
      className={"navitem " + (section === id ? "current" : "")}
      onClick={() => navigate("/" + id)}
    >
      <Icon />
      <span>{label}</span>
      {extra}
    </button>
  );
  const searchable =
    dialog === "Search"
      ? [
          ...sites.map((s) => [s.name, s.ref + " · " + s.city, "/sites/" + s.id]),
          ...db.notices.map((n) => [n.title, n.id + " · " + getSite(n.site).name, "/notices/" + n.id]),
          ...db.rams.map((r) => [r.title, r.id + " · " + getSite(r.site).name, "/rams/" + r.id]),
          ...db.checks.map((c) => [
            modules[c.kind].name + " " + c.id,
            getSite(c.site).name + " · " + fmt(c.date),
            "/" + c.kind + "/" + c.id,
          ]),
        ]
          .filter((row) => row.join(" ").toLowerCase().includes(q.toLowerCase()))
          .slice(0, 20)
      : [];
  return (
    <div className={"workspace " + (compact ? "compact " : "") + (mobile ? "mobile-open" : "")}>
      {mobile && (
        <button className="backdrop" aria-label="Dismiss navigation" onClick={() => show(false)} />
      )}
      <aside className="sidebar">
        <button className="brand" aria-label="SHEQ dashboard" onClick={() => navigate("/")}>
          <svg width="35" height="39" viewBox="0 0 40 44" fill="none">
            <path
              d="M20 2 37 8V20Q37 33 20 42 3 33 3 20V8Z"
              stroke="var(--brand)"
              strokeWidth="3.6"
              strokeLinejoin="round"
            />
            <path
              d="M12 21 18 27 29 15"
              stroke="white"
              strokeWidth="3.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span>SHEQ</span>
        </button>
        <nav>
          <div className="navgroup">Workspace</div>
          {nav("", "Dashboard", LayoutDashboard)}
          {nav("sites", "Sites", Building2)}
          <button
            title="Health & Safety"
            className={"navitem " + (inside ? "active-parent" : "")}
            aria-expanded={expand}
            onClick={() => {
              if (compact) {
                collapse(false);
                toggle(true);
              } else toggle(!expand);
            }}
          >
            <ShieldCheck />
            <span>Health &amp; Safety</span>
            <ChevronDown className={expand ? "rotate-180" : ""} />
          </button>
          {expand && (
            <div className="subnav">
              {hs.map(([id, label]) => (
                <button
                  key={id}
                  className={section === id ? "selected" : ""}
                  onClick={() => navigate("/" + id)}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          {nav("reports", "Reports", ChartNoAxesCombined)}
          {nav(
            "rams",
            "RAMS",
            Files,
            <em>
              <Sparkles />
              AI
            </em>,
          )}
          <div className="navgroup">Coming soon</div>
          {Object.entries(soon).map(([key, [name, Icon]]) => nav(key, name, Icon, <LockKeyhole />))}
        </nav>
        <div className="sidefoot">
          {nav("settings", "Settings", Settings)}
          <button className="navitem" title="Help & support" onClick={() => set("Help & support")}>
            <CircleHelp />
            <span>Help &amp; support</span>
            <ArrowUpRight />
          </button>
          <div className="demolabel">
            <i />
            Demo workspace
          </div>
        </div>
      </aside>
      <div className="mainarea">
        <header className="topbar">
          <div className="actions">
            <button
              aria-label="Toggle sidebar"
              className="icon desktop"
              onClick={() => collapse(!compact)}
            >
              <PanelLeft />
            </button>
            <button aria-label="Open navigation" className="icon mobile" onClick={() => show(true)}>
              <Menu />
            </button>
            <span className="sep" />
            <button className="scope" onClick={() => set("Select site")}>
              <MapPin />
              <span>{current?.name || "All sites"}</span>
              <ChevronDown />
            </button>
          </div>
          <div className="tools">
            <button aria-label="Search workspace" className="globalsearch" onClick={() => set("Search")}>
              <Search />
              <span>Search workspace…</span>
              <kbd>Ctrl K</kbd>
            </button>
            <button
              className="icon theme"
              aria-label="Change theme"
              onClick={() => patch({ dark: !dark })}
            >
              {dark ? <Sun /> : <Moon />}
            </button>
            <button
              aria-label="Notifications"
              className="icon bell"
              onClick={() => set("Notifications")}
            >
              <Bell />
              {unread.length > 0 && <i />}
            </button>
            <span className="sep" />
            <button
              className="profile"
              aria-label="Profile and settings"
              onClick={() => navigate("/settings")}
            >
              <span className="avatar">
                {profile.name
                  .split(" ")
                  .map((n) => n[0])
                  .slice(0, 2)
                  .join("")}
              </span>
              <span>
                <b>{profile.name}</b>
                <small>{profile.role}</small>
              </span>
              <ChevronDown />
            </button>
          </div>
        </header>
        <main>
          {!db.saved && (
            <div className="alert">
              Browser storage is unavailable or full. New changes are temporary. Remove an uploaded image
              or export your work.
            </div>
          )}
          <Content key={path + scope} parts={path.slice(1).split("/")} />
        </main>
      </div>
      {message && (
        <div className="toaster" role="status">
          <Check />
          {message}
        </div>
      )}
      {dialog && (
        <Modal title={dialog} onClose={close}>
          {(dialog === "Select site" || dialog === "Search") && (
            <SearchBox
              autoFocus
              value={q}
              onChange={query}
              placeholder={
                dialog === "Search" ? "Search sites, inspections, notices and RAMS" : "Search sites"
              }
            />
          )}
          {dialog === "Select site" && (
            <div className="dialoglist">
              {[
                { name: "All sites", id: "", city: "Active projects" },
                ...sites.filter((s) => !s.archived),
              ]
                .filter((s) => (s.name + s.city).toLowerCase().includes(q.toLowerCase()))
                .map((s) => (
                  <button
                    key={s.id}
                    onClick={() => {
                      patch({ scope: s.id });
                      navigate("/");
                    }}
                  >
                    <Building2 />
                    {s.name}
                    {scope === s.id && <Check />}
                  </button>
                ))}
            </div>
          )}
          {dialog === "Search" && (
            <div className="dialoglist">
              {searchable.map(([name, desc, url]) => (
                <button
                  key={url}
                  onClick={() => {
                    patch({ scope: "" });
                    navigate(url);
                  }}
                >
                  <span>
                    {name}
                    <small>{desc}</small>
                  </span>
                  <ChevronRight />
                </button>
              ))}
              {!searchable.length && <Empty />}
            </div>
          )}
          {dialog === "Notifications" && (
            <>
              <div className="between">
                <p>{unread.length} unread</p>
                <button
                  className="link"
                  onClick={() => patch({ read: [...db.read, ...unread.map((n) => n.id)] })}
                >
                  Mark all as read
                </button>
              </div>
              <div className="dialoglist">
                {warnings.map((n) => (
                  <button
                    key={n.id}
                    onClick={() => {
                      patch({ read: [...db.read, n.id] });
                      navigate("/notices/" + n.id);
                    }}
                  >
                    <TriangleAlert />
                    <span>
                      {n.title}
                      <small>
                        {getSite(n.site).name} · Overdue since {fmt(n.due)}
                      </small>
                    </span>
                    {!db.read.includes(n.id) && <Badge tone="red">New</Badge>}
                  </button>
                ))}
                {!warnings.length && <Empty text="No overdue actions" />}
              </div>
            </>
          )}
          {dialog === "Help & support" && (
            <div className="stack">
              <h3>How do I start an inspection?</h3>
              <p>
                Choose a site, open Inspections and select New inspection. Save a draft at any point, or
                complete each check and sign to submit.
              </p>
              <h3>How do I close a notice?</h3>
              <p>
                Open a notice, record the corrective work and add evidence. Submit for review and verify
                with a typed sign-off.
              </p>
              <h3>Where is my data stored?</h3>
              <p>
                All demo records live in this browser. Download a report or restore the original samples
                in Settings. Use fictional information only.
              </p>
              <button className="btn" onClick={() => navigate("/settings")}>
                Open settings
              </button>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}
export default function Workspace() {
  const path = usePathname();
  const [ready, set] = useState(false);
  useEffect(() => {
    Promise.resolve(useStore.persist.rehydrate()).then(() => set(true));
  }, []);
  return ready ? (
    <Shell path={path} />
  ) : (
    <div className="loading">
      <ShieldCheck />
      SHEQ
    </div>
  );
}
