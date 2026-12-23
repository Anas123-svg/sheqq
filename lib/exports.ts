import { fmt, day } from "./store";
import { padWidth, padHeight, type Signature } from "./signatures";
export type PdfImage = string | { src: string; caption: string };
export function makeCsv(rows: (string | number)[][]) {
  return rows
    .map((r) =>
      r
        .map(
          (v) =>
            '"' +
            String(v)
              .replace(/^[=+@-]/, "'$&")
              .replaceAll('"', '""') +
            '"',
        )
        .join(","),
    )
    .join("\r\n");
}
export async function makePdf(
  title: string,
  rows: string[][],
  headers?: string[],
  images: PdfImage[] = [],
  signatures?: Record<string, Signature>,
) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF({ orientation: headers && headers.length > 5 ? "landscape" : "portrait" });
  const width = doc.internal.pageSize.getWidth();
  const head = () => {
    doc.setFillColor("#22253d");
    doc.rect(0, 0, width, 25, "F");
    doc.setFontSize(17);
    doc.setTextColor(255, 255, 255);
    doc.text("SHEQ", 13, 16);
    doc.setFontSize(9);
    doc.text("DEMO   /   NOT FOR SITE USE     •     " + fmt(day()), width - 13, 16, { align: "right" });
  };
  head();
  doc.setTextColor("#22253d");
  doc.setFontSize(15);
  const lines = doc.splitTextToSize(title, width - 27);
  doc.text(lines, 13, 37);
  autoTable(doc, {
    startY: 42 + (lines.length - 1) * 6,
    margin: { top: 33 },
    rowPageBreak: signatures ? "avoid" : "auto",
    head: [headers || ["Item", "Details"]],
    body: rows,
    headStyles: { fillColor: "#e31c4e" },
    alternateRowStyles: { fillColor: "#f4f5fa" },
    styles: { fontSize: 9, cellPadding: 3 },
    didParseCell({ section, row, column, cell }) {
      if (section === "body" && column.index === 1 && signatures?.[rows[row.index][0]]?.length) {
        cell.styles.cellPadding = { top: 3, left: 3, right: 3, bottom: 25 };
      }
    },
    didDrawCell({ section, row, column, cell }) {
      if (!signatures || section !== "body" || column.index !== 1 || row.index < 0) return;
      const strokes = signatures[rows[row.index][0]];
      if (!strokes?.length) return;
      const scale = Math.min((cell.width - 6) / padWidth, 21 / padHeight);
      const left = cell.x + 3;
      const top = cell.y + cell.height - 23;
      doc.saveGraphicsState();
      doc.setDrawColor("#22253d").setLineWidth(0.36).setLineCap("round").setLineJoin("round");
      for (const stroke of strokes) {
        if (!stroke.length) continue;
        const deltas = stroke
          .slice(1)
          .map(([x, y], i) => [(x - stroke[i][0]) * scale, (y - stroke[i][1]) * scale]);
        doc.lines(
          deltas.length ? deltas : [[0.01, 0]],
          left + stroke[0][0] * scale,
          top + stroke[0][1] * scale,
        );
      }
      doc.restoreGraphicsState();
    },
    didDrawPage: head,
  });
  for (const [i, image] of images.filter(Boolean).entries()) {
    doc.addPage();
    head();
    const src = typeof image === "string" ? image : image.src;
    if (typeof image !== "string") {
      doc.setTextColor("#22253d");
      doc.setFontSize(11);
      doc.text("Photo " + (i + 1) + " · " + image.caption, 15, 35);
    }
    const im = doc.getImageProperties(src);
    const scale = Math.min(
      (width - 30) / im.width,
      (doc.internal.pageSize.getHeight() - 55) / im.height,
    );
    doc.addImage(src, "JPEG", 15, 40, im.width * scale, im.height * scale);
  }
  return doc;
}
