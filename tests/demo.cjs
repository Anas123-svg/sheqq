const test = require("node:test");
const assert = require("node:assert/strict");
const {
  seed,
  day,
  within,
  overdue,
  average,
  update,
  draftText,
  nextId,
} = require("../.checks/store.js");
const { questions, result, modules } = require("../.checks/checklists.js");
const { makeCsv, makePdf } = require("../.checks/exports.js");
const { overview } = require("../.checks/overview.js");
const { emptyFilters, registerRows, inspectionStats } = require("../.checks/inspections.js");
const demo = seed();

test("Inspection list uses active sites, inspection records and the requested window", () => {
  const sites = demo.sites.filter((site) => !site.archived);
  const all = registerRows(demo.checks, sites, emptyFilters);
  assert.equal(all.length, demo.checks.filter((c) => c.kind === "inspections").length);
  assert.ok(all.every((r) => r.record.kind === "inspections"));
  assert.equal(registerRows(demo.checks, [], emptyFilters).length, 0);
  const recent = registerRows(demo.checks, sites, { ...emptyFilters, days: 7 });
  assert.ok(recent.length && recent.length < all.length);
  assert.ok(recent.every((r) => within(r.record.date, 7)));
  const draft = all.find((r) => r.record.draft);
  assert.equal(draft.answered, 4);
  assert.equal(draft.record.answers.length, 63);
});

test("Inspection search, site, inspector and findings filters combine", () => {
  const rows = registerRows(demo.checks, demo.sites, emptyFilters);
  const { record, site } = rows.find((r) => r.red > 0 && !r.record.draft);
  const filters = {
    ...emptyFilters,
    search: " " + record.id.toLowerCase() + "  " + site.city.toUpperCase() + " ",
    site: site.id,
    inspector: record.by,
    finding: "red",
  };
  const match = registerRows(demo.checks, demo.sites, filters);
  assert.deepEqual(
    match.map((r) => r.record.id),
    [record.id],
  );
  for (const change of [{ site: "unknown" }, { inspector: "another" }, { finding: "none" }]) {
    assert.deepEqual(registerRows(demo.checks, demo.sites, { ...filters, ...change }), []);
  }
});

test("Unanswered and N/A checks are excluded from findings and scores", () => {
  const answers = [{ mark: 10 }, { mark: 5 }, { mark: 0 }, { mark: -1 }, {}];
  assert.deepEqual(inspectionStats(answers), { answered: 4, score: 50, red: 1, amber: 1 });
  const check = { ...demo.checks.find((c) => c.kind === "inspections"), answers: [{}], draft: true };
  assert.equal(registerRows([check], demo.sites, { ...emptyFilters, finding: "none" }).length, 0);
});

test("Dashboard covers every original category, including zero counts and unscored records", () => {
  const { rows, measures } = overview([], [], demo.summaries, 7);
  assert.deepEqual(
    rows.map((r) => r.category),
    [
      "Health & Safety",
      "Quality Assurance",
      "Environmental",
      "Document Control",
      "Temporary Works",
      "Commercial Checklist",
      "Scaffold",
      "Non-compliance notices",
    ],
  );
  assert.deepEqual(rows[0].marks, { green: 0, amber: 0, red: 0 });
  assert.deepEqual(rows[2], {
    category: "Environmental",
    count: 1,
    marks: { green: 10, amber: 0, red: 0 },
  });
  assert.equal(rows[6].marks, undefined);
  assert.equal(rows[7].count, 0);
  assert.deepEqual(
    measures.map((m) => m.percent),
    [0, 0, 0],
  );
});

test("Dashboard marks and percentages match the original example for equivalent data", () => {
  const answers = [...Array(1359).fill({ mark: 10 }), ...Array(15).fill({ mark: 5 }), { mark: -1 }, {}];
  const check = { date: day(), answers };
  const checks = [
    check,
    ...Array(33).fill({ ...check, answers: [] }),
    { ...check, draft: true },
    { ...check, date: day(-7) },
    { ...check, date: day(1) },
  ];
  const { rows, measures } = overview(checks, [{ date: day(-7) }], [], 7);
  assert.deepEqual(rows[0], {
    category: "Health & Safety",
    count: 34,
    marks: { green: 1359, amber: 15, red: 0 },
  });
  assert.deepEqual(
    measures.map((m) => [m.count, m.reference, m.percent]),
    [
      [15, 750, 2],
      [0, 70, 0],
      [0, 10, 0],
    ],
  );
});

test("Dashboard includes closed notices issued in range and preserves percentages above 100", () => {
  const notices = Array(11).fill({ date: day(-6), status: "Closed" });
  const { rows, measures } = overview(
    [{ date: day(), answers: [{ mark: 0 }] }],
    notices,
    [
      { ...demo.summaries[0], red: 70 },
      { ...demo.summaries[0], date: day(-8), red: 5 },
    ],
    7,
  );
  assert.equal(rows[7].count, 11);
  assert.equal(measures[1].count, 71);
  assert.equal(measures[2].percent, 110);
});

test("Every seeded record has a unique ID and valid project", () => {
  const all = [...demo.checks, ...demo.notices, ...demo.rams, ...demo.visits];
  assert.equal(new Set(all.map((r) => r.id)).size, all.length);
  for (const row of all) assert.ok(demo.sites.some((s) => s.id === row.site));
  for (const n of demo.notices)
    assert.ok(demo.checks.some((c) => c.id === n.linked && c.site === n.site && !c.draft));
  for (const k of Object.values(modules)) assert.ok(!all.some((c) => c.id === nextId(k.prefix, all)));
});
test("Inspection groups and score calculations", () => {
  assert.deepEqual(
    modules.inspections.sections.map((s) => s[1].length),
    [13, 18, 21, 11],
  );
  assert.equal(questions("observations").length, 7);
  assert.equal(result([{ mark: 10 }, { mark: 5 }, { mark: 0 }, { mark: -1 }, {}]), 50);
  assert.equal(result([{ mark: -1 }, {}]), null);
  for (const c of demo.checks) assert.equal(questions(c.kind).length, c.answers.length);
  assert.equal(average([{ kind: "inspections", draft: true, answers: [{ mark: 10 }] }]), null);
});
test("Period boundaries and verified closure", () => {
  assert.equal(within(day(-29), 30), true);
  assert.equal(within(day(-30), 30), false);
  assert.equal(day(1, "2024-02-28"), "2024-02-29");
  const before = demo.notices.filter(overdue);
  const changed = update(demo.notices, { ...before[0], status: "Closed", closed: day() });
  assert.equal(changed.filter(overdue).length, before.length - 1);
  assert.equal(changed.length, demo.notices.length);
  assert.equal(demo.notices.filter(overdue).length, before.length);
});
test("Simulated RAMS incorporates the selected site and activity", () => {
  const sample = draftText(1, demo.sites[1], "Painting");
  assert.match(sample.scope, /Painting/);
  assert.ok(sample.scope.includes(demo.sites[1].name));
  assert.notEqual(sample.method, draftText(0, demo.sites[1], "Painting").method);
});
test("CSV escaping and spreadsheet formula protection", () => {
  assert.equal(makeCsv([["a,b", 'He said "OK"', "=1+2"]]), '"a,b","He said ""OK""","\'=1+2"');
});
test("Full inspection PDF contains multiple pages and a demo label", async () => {
  const doc = await makePdf(
    "Inspection INS-1001",
    questions("inspections").map((name) => [name, "10"]),
  );
  const bytes = Buffer.from(doc.output("arraybuffer"));
  assert.equal(bytes.subarray(0, 5).toString(), "%PDF-");
  assert.ok(doc.getNumberOfPages() > 1);
  assert.ok(bytes.includes("NOT FOR SITE USE"));
  assert.ok(bytes.includes("Welfare arrangements"));
  assert.ok(bytes.includes("Supervision"));
});
