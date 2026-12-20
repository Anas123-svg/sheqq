import { fmt, day } from "./store";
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
  images: string[] = [],
) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF({ orientation: headers && headers.length > 5 ? "landscape" : "portrait" });
  const width = doc.internal.pageSize.getWidth();
  const head = () => {
    doc.setFillColor("#22253d");
    doc.rect(0, 0, width, 25, "F");
    doc.setFontSize(17);
    doc.setTextColor(255, 255, 255);
    doc.text("SHEQQ", 13, 16);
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
    head: [headers || ["Item", "Details"]],
    body: rows,
    headStyles: { fillColor: "#e31c4e" },
    alternateRowStyles: { fillColor: "#f4f5fa" },
    styles: { fontSize: 9, cellPadding: 3 },
    didDrawPage: head,
  });
  for (const src of images.filter(Boolean)) {
    doc.addPage();
    head();
    const im = doc.getImageProperties(src);
    const scale = Math.min(
      (width - 30) / im.width,
      (doc.internal.pageSize.getHeight() - 55) / im.height,
    );
    doc.addImage(src, "JPEG", 15, 40, im.width * scale, im.height * scale);
  }
  return doc;
}
