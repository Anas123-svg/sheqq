import { day, fmt, pct, overdue } from "./store";
import { rangeLabel } from "./report-dates";
import {
  type Report,
  type DataTable,
  activity,
  breakdown,
  groupTable,
  registerTable,
} from "./reports";

export type ReportFormat = "summary" | "full" | "table";
export async function makeReportPdf(
  report: Report,
  format: ReportFormat,
  view: string,
  table: DataTable,
) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const navy = "#22253d",
    pink = "#e31c4e",
    muted = "#626780",
    line = "#e5e6ef",
    soft = "#f5f6fb",
    green = "#087654",
    red = "#c63828",
    amber = "#df9019";
  const series = ["#f73760", "#7970b5", "#46537f"];
  const r = report;
  const period = rangeLabel(r.range);
  const title = format === "table" ? view : "Safety performance";
  doc.setProperties({ title: "SHEQ - " + title + " - " + period });
  function text(
    value: string,
    x: number,
    y: number,
    size = 10,
    color = navy,
    bold = false,
    right = false,
  ) {
    doc
      .setTextColor(color)
      .setFont("helvetica", bold ? "bold" : "normal")
      .setFontSize(size);
    doc.text(value, x, y, { align: right ? "right" : "left" });
  }
  function fit(label: string, width: number, size = 10) {
    doc.setFont("helvetica", "normal").setFontSize(size);
    if (doc.getTextWidth(label) <= width) return label;
    const first = doc.splitTextToSize(label, width - 5)[0];
    return first + "...";
  }
  function top(label: string) {
    const width = doc.internal.pageSize.getWidth();
    doc.setFillColor(navy).rect(0, 0, width, 22, "F");
    doc.setFillColor(pink).rect(0, 22, width, 1.2, "F");
    text("SHEQ", 14, 14, 17, "#ffffff", true);
    text("DEMO   /   NOT FOR SITE USE", width - 14, 13, 9, "#ffffff", false, true);
    text(label, 14, 36, 17, navy, true);
    text(period, width - 14, 36, 10, navy, false, true);
    text(fit(r.caption, width - 28), 14, 44, 10, muted);
  }
  function summary() {
    top("Executive summary");
    const cards = [
      ["Inspection score", pct(r.score), pink],
      ["Completed records", String(r.records.length), navy],
      ["Total findings", String(r.red + r.amber), navy],
      ["Open notices", String(r.open.length), r.late.length ? red : green],
    ];
    cards.forEach(([label, value, color], i) => {
      const x = 14 + i * 46.5;
      doc.setFillColor(soft).roundedRect(x, 52, 42.5, 24, 2.5, 2.5, "F");
      text(label, x + 4, 60, 9, muted);
      text(value, x + 4, 70, 17, color, true);
    });
    text("Reporting activity", 14, 90, 13, navy, true);
    const buckets = activity(r);
    const peak = Math.max(1, ...buckets.map((b) => b.count)),
      width = 174 / buckets.length;
    const bar = Math.min(width * 0.58, 16);
    doc.setDrawColor(line).line(18, 138, 192, 138);
    buckets.forEach((b, i) => {
      const x = 18 + (i + 0.5) * width;
      let y = 138;
      [b.inspections, b.observations, b.setup].forEach((value, j) => {
        if (!value) return;
        const h = (value * 35) / peak;
        y -= h;
        doc.setFillColor(series[j]).rect(x - bar / 2, y, bar, h, "F");
      });
      doc.setFont("helvetica", "normal").setTextColor(muted).setFontSize(7);
      doc.text(b.label, x, 144, { align: "center" });
      doc.setTextColor(navy).text(String(b.count), x, y - 2, { align: "center" });
    });
    ["Inspections", "Observations", "Site setup checks"].forEach((label, i) => {
      const x = 35 + i * 50;
      doc.setFillColor(series[i]).circle(x, 154, 1.3, "F");
      text(label, x + 3.5, 155, 8.5, muted);
    });
    const groups = [
      {
        title: "Completed records",
        rows: [
          ["Inspections", r.inspections],
          ["Observations", r.observations],
          ["Site setup checks", r.setup],
        ],
      },
      {
        title: "Findings and notices",
        rows: [
          ["Red findings", r.red],
          ["Amber findings", r.amber],
          ["Notices issued", r.notices.length],
          ["Overdue actions", r.late.length],
        ],
      },
    ];
    groups.forEach(({ title, rows }, i) => {
      const x = 14 + i * 95;
      text(title, x, 173, 12, navy, true);
      rows.forEach(([name, count], j) => {
        const y = 185 + 10 * j;
        doc.setDrawColor(line).line(x, y - 6.5, x + 87, y - 6.5);
        text(String(name), x, y, 9.5, muted);
        text(
          String(count),
          x + 87,
          y,
          10,
          j === 0 && i ? red : j === 1 && i ? amber : navy,
          true,
          true,
        );
      });
    });
    text("Sites with the most overdue actions", 14, 231, 12, navy, true);
    const sites = breakdown(r, "Site performance")
      .map((s) => ({ name: s.name, count: s.actions.filter(overdue).length }))
      .filter((s) => s.count)
      .sort((a, b) => b.count - a.count)
      .slice(0, 3);
    sites.forEach((s, i) => {
      text(fit(s.name, 148), 14, 240 + i * 8);
      text(String(s.count), 196, 240 + i * 8, 10, red, true, true);
    });
    if (!sites.length) text("No overdue actions for the selected period.", 14, 241, 10, muted);
    text(
      "Scores average completed, scored inspections. Findings count red and amber answers.",
      14,
      268,
      8.5,
      muted,
    );
    text(
      "Notice status is current for notices issued in the selected period. Drafts are excluded.",
      14,
      274,
      8.5,
      muted,
    );
  }
  function append(label: string, data: DataTable, newPage = true) {
    const wide = data.headers.length > 5;
    if (newPage) doc.addPage("a4", wide ? "landscape" : "portrait");
    if (!data.rows.length) {
      top(label);
      text("No matching records.", 14, 58, 10, muted);
      return;
    }
    autoTable(doc, {
      head: [data.headers],
      body: data.rows,
      startY: 51,
      margin: { top: 51, left: 14, right: 14, bottom: 20 },
      headStyles: { fillColor: navy, textColor: "#ffffff", fontStyle: "bold" },
      alternateRowStyles: { fillColor: soft },
      styles: {
        fontSize: wide ? 8.5 : 9.5,
        cellPadding: 2.8,
        textColor: navy,
        overflow: "linebreak",
      },
      rowPageBreak: "avoid",
      didDrawPage: () => top(label),
    });
  }
  if (format === "table") {
    if (table.headers.length > 5) {
      doc.addPage("a4", "landscape");
      doc.deletePage(1);
    }
    append(view, table, false);
  } else {
    summary();
    if (format === "full") {
      for (const group of ["Site performance", "Person in control", "Monthly"] as const) {
        append(group, groupTable(breakdown(r, group), group));
      }
      append("Completed records", registerTable(r.records));
      append("Non-compliance notices", {
        headers: ["Ref", "Notice", "Site", "Assigned to", "Issued", "Due", "Status"],
        rows: r.notices.map((n) => [
          n.id,
          n.title,
          r.projects.get(n.site)!.name,
          n.assigned,
          n.date,
          n.due,
          n.status + (overdue(n) ? " · Overdue" : ""),
        ]),
      });
    }
  }
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    const width = doc.internal.pageSize.getWidth(),
      height = doc.internal.pageSize.getHeight();
    doc.setDrawColor(line).line(14, height - 15, width - 14, height - 15);
    text("SHEQ    /    Generated " + fmt(day()), 14, height - 9, 8, muted);
    text(i + " / " + pages, width - 14, height - 9, 8, muted, false, true);
  }
  return doc;
}
