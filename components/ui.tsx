"use client";
import { useId, useState, ReactNode } from "react";
import {
  ArrowLeft,
  ArrowDownUp,
  ArrowDown,
  ArrowUp,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Download,
  FileSearch,
  ImagePlus,
  LockKeyhole,
  ZoomIn,
  Search,
  X,
} from "lucide-react";
import {
  ColumnDef,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  getPaginationRowModel,
  useReactTable,
  SortingState,
} from "@tanstack/react-table";
import * as Dialog from "@radix-ui/react-dialog";
import { Site, useStore } from "@/lib/store";
import { makeCsv, makePdf, type PdfImage } from "@/lib/exports";
import type { Signature } from "@/lib/signatures";
import { cn } from "@/lib/utils";
export function go(path: string) {
  if (path === location.pathname) return;
  history.pushState(null, "", path);
  window.scrollTo(0, 0);
}
export function toast(message: string) {
  window.dispatchEvent(new CustomEvent("sheq-toast", { detail: message }));
}
export function PageHead({
  title,
  info,
  back,
  children,
}: {
  title: string;
  info?: ReactNode;
  back?: string;
  children?: ReactNode;
}) {
  return (
    <div className="pagehead">
      <div>
        {back && (
          <button type="button" className="link back" onClick={() => go(back)}>
            <ArrowLeft />
            Back
          </button>
        )}
        <h1>{title}</h1>
        {info && <p>{info}</p>}
      </div>
      <div className="actions">{children}</div>
    </div>
  );
}
export function Card({
  title,
  extra,
  children,
  className,
}: {
  title?: ReactNode;
  extra?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("card", className)}>
      {(title || extra) && (
        <div className="cardhead">
          <h2>{title}</h2>
          {extra}
        </div>
      )}
      {children}
    </section>
  );
}
export function Badge({ children, tone = "" }: { children: ReactNode; tone?: string }) {
  const map: Record<string, string> = {
    Open: "blue",
    "In progress": "amber",
    "In review": "purple",
    Draft: "muted",
    Closed: "green",
    Completed: "green",
    Approved: "green",
    Prohibition: "red",
    Improvement: "amber",
    Overdue: "red",
    Active: "green",
  };
  return <span className={"badge " + (tone || map[String(children)] || "muted")}>{children}</span>;
}
export function Bar({ value }: { value: number | null }) {
  return value === null ? (
    <span className="dim">—</span>
  ) : (
    <div className="barwrap">
      <div className="track">
        <span
          style={{
            width: value + "%",
            background: value < 75 ? "var(--red)" : value < 90 ? "var(--amber)" : "var(--green)",
          }}
        />
      </div>
      <b>{value}%</b>
    </div>
  );
}
export function Empty({
  text = "No records found",
  children,
}: {
  text?: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty">
      <FileSearch />
      <h3>{text}</h3>
      {children}
    </div>
  );
}
export function Tabs({
  value,
  set,
  items,
}: {
  value: string;
  set: (v: string) => void;
  items: string[];
}) {
  return (
    <div className="tabs">
      {items.map((item) => (
        <button
          key={item}
          aria-pressed={item === value}
          className={item === value ? "active" : ""}
          onClick={() => set(item)}
        >
          {item}
        </button>
      ))}
    </div>
  );
}
export function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Dialog.Root open onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content aria-describedby={undefined} className="modal">
          <div className="between">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close aria-label="Close" className="icon">
              <X />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export function SearchBox({
  value,
  onChange,
  placeholder = "Search…",
  autoFocus,
}: {
  value: string;
  onChange: (s: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
}) {
  return (
    <div className="searchbox">
      <Search />
      <input
        autoFocus={autoFocus}
        type="search"
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
export function Period() {
  const { period, patch } = useStore();
  return (
    <label className="period">
      <CalendarDays />
      <select
        aria-label="Date range"
        value={period}
        onChange={(e) => patch({ period: +e.target.value })}
      >
        {[7, 30, 90, 365].map((i) => (
          <option value={i} key={i}>
            Last {i} days
          </option>
        ))}
      </select>
      <ChevronDown />
    </label>
  );
}
export function Field({
  label,
  children,
  full,
}: {
  label: string;
  children: ReactNode;
  full?: boolean;
}) {
  return (
    <label className={full ? "field full" : "field"}>
      <span>{label}</span>
      {children}
    </label>
  );
}
export function SiteField({
  value,
  onChange,
  disabled = false,
}: {
  value: string;
  onChange: (s: string) => void;
  disabled?: boolean;
}) {
  const { sites } = useStore();
  return (
    <Field label="Project site">
      <select required value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
        {sites
          .filter((s) => !s.archived || s.id === value)
          .map((s) => (
            <option value={s.id} key={s.id}>
              {s.name} · {s.ref}
            </option>
          ))}
      </select>
    </Field>
  );
}
export function ProjectPicker({
  site,
  locked,
  onChange,
}: {
  site: Site;
  locked: boolean;
  onChange: (id: string) => void;
}) {
  const sites = useStore((s) => s.sites);
  return (
    <label className="field editor-project">
      <span>Project site</span>
      <span className="project-select">
        <SiteArt site={site} />
        <span>
          <b>{site.name}</b>
          <small>
            {site.city} · {site.ref}
          </small>
        </span>
        {locked ? <LockKeyhole /> : <ChevronDown />}
        <select
          aria-label="Project site"
          value={site.id}
          disabled={locked}
          onChange={(e) => onChange(e.target.value)}
        >
          {sites
            .filter((s) => !s.archived || s.id === site.id)
            .map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} · {s.ref}
              </option>
            ))}
        </select>
      </span>
    </label>
  );
}
export function Photo({ src, title }: { src: string; title: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="check-photo"
        onClick={() => setOpen(true)}
        aria-label={"View photo for " + title}
      >
        <img src={src} alt="" />
        <ZoomIn />
      </button>
      {open && (
        <Modal title={title} onClose={() => setOpen(false)}>
          <img className="check-enlargement" src={src} alt={title} />
        </Modal>
      )}
    </>
  );
}
export function ImageInput({
  value,
  set,
  label = "Photo evidence",
  onBusy,
}: {
  value: string;
  set: (s: string) => void;
  label?: string;
  onBusy?: (busy: boolean) => void;
}) {
  const [busy, toggle] = useState(false);
  async function upload(file: File) {
    toggle(true);
    onBusy?.(true);
    try {
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement("canvas");
      const k = Math.min(1, 820 / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.round(bitmap.width * k);
      canvas.height = Math.round(bitmap.height * k);
      canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      set(canvas.toDataURL("image/jpeg", 0.74));
    } catch {
      toast("Select a supported image file.");
    } finally {
      toggle(false);
      onBusy?.(false);
    }
  }
  return (
    <div className="upload">
      {value && <img src={value} alt={label} />}
      <label>
        <ImagePlus />
        {busy ? "Reading image…" : value ? "Replace image" : label}
        <input
          type="file"
          disabled={busy}
          accept="image/*"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) upload(file);
          }}
        />
      </label>
      {value && (
        <button
          type="button"
          className="icon"
          disabled={busy}
          aria-label="Remove image"
          onClick={() => set("")}
        >
          <X />
        </button>
      )}
    </div>
  );
}
export function Data({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="data">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}
export type Column<T> = {
  name: string;
  value: (t: T) => string | number;
  render?: (t: T) => ReactNode;
};
export function Grid<T>({
  rows,
  cols,
  open,
  openLabel,
  size = 10,
  initialSort = [],
  compactSort = false,
}: {
  rows: T[];
  cols: Column<T>[];
  open?: (r: T) => void;
  openLabel?: (r: T) => string;
  size?: number;
  initialSort?: SortingState;
  compactSort?: boolean;
}) {
  const [sorting, setSorting] = useState<SortingState>(initialSort);
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(rows.length / size)),
    index = Math.min(page, pages - 1);
  const columns: ColumnDef<T>[] = cols.map((c) => ({
    id: c.name,
    accessorFn: c.value,
    header: c.name,
    cell: (info) => (c.render ? c.render(info.row.original) : String(info.getValue() ?? "—")),
  }));
  const table = useReactTable({
    columns,
    data: rows,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    state: { sorting, pagination: { pageIndex: index, pageSize: size } },
    onSortingChange: (fn) => {
      setSorting(fn);
      setPage(0);
    },
    autoResetPageIndex: false,
  });
  if (!rows.length) return <Empty />;
  return (
    <>
      {compactSort && (
        <label className="compactsort">
          Sort by
          <select
            value={sorting[0] ? (sorting[0].desc ? "-" : "+") + sorting[0].id : ""}
            onChange={(e) => {
              const key = e.target.value;
              setSorting(key ? [{ id: key.slice(1), desc: key[0] === "-" }] : []);
              setPage(0);
            }}
          >
            <option value="">Default order</option>
            {cols.flatMap(({ name }) =>
              [false, true].map((desc) => (
                <option key={name + desc} value={(desc ? "-" : "+") + name}>
                  {name} {desc ? "↓" : "↑"}
                </option>
              )),
            )}
          </select>
        </label>
      )}
      <div className="tablewrap">
        <table>
          <thead>
            {table.getHeaderGroups().map((g) => (
              <tr key={g.id}>
                {g.headers.map((h) => {
                  const order = h.column.getIsSorted();
                  return (
                    <th
                      key={h.id}
                      aria-sort={
                        order === "asc" ? "ascending" : order === "desc" ? "descending" : "none"
                      }
                    >
                      <button onClick={h.column.getToggleSortingHandler()}>
                        {h.id}
                        {order === "asc" ? <ArrowUp /> : order ? <ArrowDown /> : <ArrowDownUp />}
                      </button>
                    </th>
                  );
                })}
                {open && <th />}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((r) => (
              <tr
                key={r.id}
                onClick={open ? () => open(r.original) : undefined}
                className={open ? "clickrow" : ""}
              >
                {r.getVisibleCells().map((c) => (
                  <td key={c.id}>{flexRender(c.column.columnDef.cell, c.getContext())}</td>
                ))}
                {open && (
                  <td>
                    <button aria-label={openLabel?.(r.original) ?? "Open record"} className="icon">
                      <ChevronRight />
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <div className="pagination">
          <span>
            {index * size + 1}–{Math.min((index + 1) * size, rows.length)} of {rows.length}
          </span>
          <div className="actions">
            <button
              className="icon"
              aria-label="Previous page"
              disabled={!index}
              onClick={() => setPage(index - 1)}
            >
              <ChevronLeft />
            </button>
            {index + 1} / {pages}
            <button
              className="icon"
              aria-label="Next page"
              disabled={index + 1 >= pages}
              onClick={() => setPage(index + 1)}
            >
              <ChevronRight />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
export function SiteName({ site: s, art = false }: { site: Site; art?: boolean }) {
  return (
    <div className="siteName">
      {art && <SiteArt site={s} />}
      <div>
        <strong>{s.name}</strong>
        <small>{s.city}</small>
      </div>
    </div>
  );
}
export function SiteArt({ site: s }: { site: Site }) {
  const id = useId();
  const cover = s.photo || (/^S1(0[0-9]|1[01])$/.test(s.id) ? `/sites/${s.id}.webp` : "");
  if (cover) return <img className="siteArt" src={cover} alt="" loading="lazy" />;
  const p = [
    ["#83b6de", "#315878", "#aed6eb"],
    ["#c1d5e8", "#754734", "#db9d72"],
    ["#97b3ca", "#294160", "#87aec5"],
    ["#c4d4e1", "#615446", "#d7c7ac"],
    ["#a5cddc", "#263f44", "#7eb2aa"],
  ][s.art % 5];
  return (
    <svg className="siteArt" viewBox="0 0 240 130" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor={p[0]} />
          <stop offset="1" stopColor="#f1f2ee" />
        </linearGradient>
      </defs>
      <path d="M0 0H240V130H0Z" fill={"url(#" + id + ")"} />
      <path d="M0 89H34V73H53V94H196V62H222V84H240V134H0" fill="#8594a0" />
      <g stroke="#aa7541" strokeWidth="1.5">
        <path
          d="M42 115V22H46V110M17 20H117V23H17ZM20 20 44 12 94 20 M44 13V23M93 23V50"
          fill="none"
        />
      </g>
      {[
        [
          [135, 12, 52],
          [70, 42, 43],
          [178, 67, 49],
        ],
        [
          [55, 39, 50],
          [170, 12, 49],
          [113, 69, 55],
        ],
        [
          [135, 39, 85],
          [52, 16, 35],
          [198, 28, 32],
        ],
        [
          [77, 12, 56],
          [155, 60, 64],
          [210, 31, 29],
        ],
        [
          [52, 59, 46],
          [181, 39, 52],
          [130, 63, 70],
        ],
      ][s.art % 5].map(([x, y, w], i) => (
        <g key={i} transform={"translate(" + x + " " + (y + (s.art % 3) * 5) + ")"}>
          <g transform="skewY(-19)">
            <rect x={-w} width={w} height="138" fill={p[1]} />
            {Array.from({ length: 11 }, (_, r) => (
              <g key={r}>
                <rect x={-w} y={r * 13 + 3} height="9" width={w} fill="#192e42" />
                {[0, 1, 2, 3, 4].map((j) => (
                  <rect
                    key={j}
                    x={-w + (j * w) / 5 + 1}
                    y={r * 13 + 3}
                    width={w / 5 - 2}
                    height="9"
                    fill={j % 3 ? "#395c73" : p[1]}
                  />
                ))}
              </g>
            ))}
          </g>
          <g transform="skewY(23)">
            <rect height="140" width={w} fill={p[2]} />
            {Array.from({ length: 11 }, (_, r) => (
              <g key={r}>
                <rect y={r * 13 + 3} height="9" width={w} fill="#375269" />
                {[0, 1, 2, 3, 4].map((j) => (
                  <rect
                    key={j}
                    x={(j * w) / 5 + 1}
                    y={r * 13 + 3}
                    width={w / 5 - 2}
                    height="8"
                    fill={(j + r) % 4 ? "#658198" : "#354755"}
                  />
                ))}
              </g>
            ))}
          </g>
        </g>
      ))}
    </svg>
  );
}
export function CSV({
  name,
  rows,
  label = "CSV",
}: {
  name: string;
  rows: (string | number)[][];
  label?: string;
}) {
  function save() {
    const data = makeCsv(rows);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + data], { type: "text/csv;charset=utf-8;" }));
    a.download = name + ".csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  return (
    <button type="button" className="btn" onClick={save} disabled={rows.length < 2}>
      <Download />
      {label}
    </button>
  );
}
export function PDF({
  title,
  rows,
  headers,
  images = [],
  signatures,
  label = "PDF",
}: {
  title: string;
  rows: string[][];
  headers?: string[];
  images?: PdfImage[];
  signatures?: Record<string, Signature>;
  label?: string;
}) {
  const [busy, set] = useState(false);
  async function save() {
    set(true);
    try {
      const doc = await makePdf(title, rows, headers, images, signatures);
      doc.save(title.replace(/[^A-Za-z0-9 -]/g, "") + ".pdf");
    } catch {
      toast("Could not create this PDF. Please retry.");
    } finally {
      set(false);
    }
  }
  return (
    <button type="button" className="btn" onClick={save} disabled={busy}>
      <Download />
      {busy ? "Creating…" : label}
    </button>
  );
}
