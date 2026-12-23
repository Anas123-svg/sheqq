const test = require("node:test");
const assert = require("node:assert/strict");
const { day, seed } = require("../.checks/store.js");
const {
  rollingRange,
  rangeError,
  monthGrid,
  pickDay,
  initialRange,
  daysRange,
} = require("../.checks/report-dates.js");
const {
  reportData,
  viewTable,
  defaultRegister,
  defaultFilters,
  activity,
  breakdown,
  monthRange,
} = require("../.checks/reports.js");
const { siteReport, siteRecords } = require("../.checks/sites.js");
const { makeReportPdf } = require("../.checks/report-pdf.js");
const { makeCsv } = require("../.checks/exports.js");
const db = seed();
test("JAG rolling calendar periods clamp month ends and cross leap years", () => {
  assert.deepEqual(rollingRange(1, "2026-03-31"), { from: "2026-02-28", to: "2026-03-31" });
  assert.equal(rollingRange(1, "2024-03-31").from, "2024-02-29");
  assert.equal(rollingRange(3, "2026-01-14").from, "2025-10-14");
  assert.equal(rollingRange(6, "2024-08-31").from, "2024-02-29");
  assert.deepEqual(daysRange(7, []), { from: day(-6), to: day() });
});
test("Custom dates accept single days and reverse clicks and reject invalid, reversed and future entries", () => {
  const today = "2024-03-10";
  const first = pickDay(rollingRange(1, today), today);
  assert.ok(rangeError(first, today));
  assert.equal(rangeError(pickDay(first, today), today), "");
  assert.deepEqual(pickDay(first, "2024-02-29"), { from: "2024-02-29", to: today });
  assert.ok(rangeError({ from: "2024-02-30", to: today }, today));
  assert.ok(rangeError({ from: today, to: "2024-03-11" }, today));
  assert.ok(rangeError({ from: today, to: "2024-03-09" }, today));
  assert.equal(monthGrid("2024-02").length, 42);
  assert.ok(monthGrid("2024-02").includes("2024-02-29"));
  assert.deepEqual(initialRange(new URLSearchParams("from=bad&to=" + today), first), first);
});
test("Sites, people and month groups include assigned notices without a visit in the same period", () => {
  const site = db.sites[0],
    other = db.sites[1];
  const range = { from: day(-4), to: day(-2) };
  const original = {
    ...db.checks.find((c) => !c.draft && c.kind === "inspections"),
    site: site.id,
    lead: "Project lead",
    date: day(-9),
  };
  const checks = [
    original,
    { ...original, id: "A", date: range.from },
    { ...original, id: "B", date: range.to },
    { ...original, id: "C", date: day(-3), draft: true },
    { ...original, id: "D", date: day(-1) },
  ];
  const notice = {
    ...db.notices[0],
    site: site.id,
    date: range.from,
    assigned: "Action owner",
    linked: original.id,
  };
  const data = {
    sites: [site, other],
    checks,
    notices: [notice, { ...notice, site: other.id }, { ...notice, date: day(-1) }],
  };
  const filtered = reportData(data, range, {
    site: site.id,
    kind: "inspections",
    person: "Action owner",
  });
  assert.equal(filtered.records.length, 0);
  assert.deepEqual(filtered.open, [notice]);
  const report = reportData(data, range, { site: site.id, kind: "inspections", person: "" });
  assert.deepEqual(
    report.records.map((r) => r.check.id),
    ["B", "A"],
  );
  for (const view of ["Monthly", "Site performance", "Person in control"]) {
    const groups = breakdown(report, view);
    assert.equal(
      groups.reduce((n, g) => n + g.actions.length, 0),
      1,
    );
    assert.equal(
      groups.reduce((n, g) => n + g.count, 0),
      2,
    );
  }
  assert.equal(breakdown(report, "Person in control").length, 2);
});
test("Chart intervals cover every selected day once and site reports use identical totals", () => {
  for (const range of [
    rollingRange(1),
    rollingRange(3),
    rollingRange(6),
    { from: day(-2), to: day(-2) },
    { from: day(-700), to: day() },
  ]) {
    const report = reportData(db, range, defaultFilters);
    const points = activity(report);
    assert.equal(points[0].range.from, range.from);
    assert.equal(points.at(-1).range.to, range.to);
    points.slice(1).forEach((p, i) => assert.equal(p.range.from, day(1, points[i].range.to)));
    assert.equal(
      points.reduce((n, p) => n + p.count, 0),
      report.records.length,
    );
    for (const group of breakdown(report, "Monthly")) {
      const part = reportData(db, monthRange(range, group.key), defaultFilters);
      assert.equal(group.count, part.records.length);
      assert.equal(group.actions.length, part.open.length);
    }
    const site = db.sites[0].id;
    const full = reportData(db, range, { ...defaultFilters, site });
    const scoped = siteReport(siteRecords(db, site), range);
    for (const key of ["score", "inspections", "observations", "setup", "red", "amber"])
      assert.equal(full[key], scoped[key]);
    assert.equal(full.open.length, scoped.open);
    assert.equal(full.late.length, scoped.overdue);
  }
});
test("Table search, severity and columns are honoured by CSV and PDF", async () => {
  const r = reportData(db, rollingRange(6), defaultFilters);
  const ref = r.records.find((r) => r.red > 0).check.id;
  const table = viewTable(r, "All reports", {
    query: ref,
    finding: "Red",
    hidden: ["Inspector", "Amber"],
  });
  assert.equal(table.rows.length, 1);
  assert.ok(!table.headers.includes("Inspector"));
  assert.ok(makeCsv([table.headers, ...table.rows]).includes(ref));
  const pdf = await makeReportPdf(r, "table", "All reports", table);
  assert.ok(pdf.output().includes(ref));
  assert.ok(!pdf.output().includes("(Inspector)"));
  assert.equal(pdf.getNumberOfPages(), 1);
});
test("Summary PDF stays on one page and full report includes every filtered record and notice", async () => {
  const r = reportData(db, rollingRange(6), defaultFilters);
  const table = viewTable(r, "Summary", defaultRegister);
  assert.equal(
    table.rows.find(([label]) => label === "Completed records")[1],
    String(r.records.length),
  );
  const one = await makeReportPdf(r, "summary", "Summary", table);
  assert.equal(one.getNumberOfPages(), 1);
  assert.ok(one.output().includes("Executive summary"));
  const all = await makeReportPdf(r, "full", "Summary", table);
  assert.ok(all.getNumberOfPages() >= 6);
  const content = all.output();
  for (const row of r.records) assert.ok(content.includes(row.check.id));
  for (const notice of r.notices) assert.ok(content.includes(notice.id));
  assert.ok(!content.includes(db.checks.find((c) => c.draft).id));
});
