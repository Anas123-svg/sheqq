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
const { padPoint } = require("../.checks/signatures.js");
const { overview } = require("../.checks/overview.js");
const {
  emptyFilters,
  registerRows,
  inspectionStats,
  inspectionSections,
  matchChecks,
  inspectionReport,
  inspectionIssue,
  observationLabel,
} = require("../.checks/inspections.js");
const {
  siteForm,
  sitePin,
  filterSites,
  siteRecords,
  sitePerformance,
  siteReport,
} = require("../.checks/sites.js");
const demo = seed();
const {
  noticeViews,
  defaultNoticeFilters,
  noticeRows,
  noticeCsv,
  newNotice,
  noticeErrors,
  editSummary,
  actionFeedback,
  noticeHistory,
  changeNotice,
  logNotice,
  noticeReport,
  dueLabel,
} = require("../.checks/notices.js");

test("Notice views separate deadlines from status and exports follow all active filters", () => {
  const { sites, notices } = demo;
  assert.deepEqual(
    noticeViews.map(([view]) => noticeRows(notices, sites, view).length),
    [24, 14, 10, 4, 3, 10],
  );
  const row = { ...notices[0], date: day(-6), status: "In review", due: day(-1) };
  const filters = {
    ...defaultNoticeFilters,
    site: row.site,
    assigned: row.assigned,
    search: row.id + " " + sites[0].ref.toLowerCase(),
    days: 7,
    status: row.status,
    type: row.type,
  };
  for (const view of ["overdue", "review", "open"]) {
    const rows = noticeRows([row, ...notices], sites, view, filters);
    assert.deepEqual(
      rows.map((r) => r.n),
      [row],
    );
    const [head, data] = noticeCsv(rows);
    assert.equal(data[head.indexOf("Overdue")], "Yes");
    assert.equal(data[head.indexOf("Status")], "In review");
  }
  assert.equal(noticeRows([row], sites, "", { ...filters, days: 6 }).length, 0);
  assert.equal(noticeRows([row], sites.slice(1), "").length, 0);
  assert.equal(dueLabel(row), "1 day overdue");
  assert.equal(dueLabel({ ...row, due: day() }), "Due today");
  assert.equal(noticeRows([{ ...row, status: "Closed" }], sites, "overdue").length, 0);
});

test("New notices copy the selected finding from a completed record on the same site", () => {
  const site = demo.sites[0];
  for (const kind of Object.keys(modules)) {
    const source = {
      id: "TEST-1",
      kind,
      site: site.id,
      answers: [
        { mark: 0, note: "First" },
        { mark: 10 },
        { mark: 5, note: "Third", photo: "image" },
      ],
    };
    const create = (options) => newNotice("NC-1", site, "Issuer", { ...source, ...options }, 3);
    const notice = create({});
    assert.equal(notice.sourceCheck, 3);
    assert.equal(notice.issue, "Third");
    assert.equal(notice.title, questions(kind)[2]);
    assert.equal(notice.photo, "image");
    assert.equal(notice.linked, source.id);
    assert.equal(create({ draft: true }).linked, "");
    assert.equal(create({ site: demo.sites[1].id }).linked, "");
    assert.deepEqual(
      noticeErrors({ ...notice, title: "  ", due: day(-1) }).map((e) => e.field),
      ["title", "due", "action"],
    );
    assert.deepEqual(noticeErrors({ ...notice, action: "Demo action", due: day() }), []);
  }
});

test("Notice edits describe the changed fields without duplicating photos in history", () => {
  const original = demo.notices[0];
  assert.equal(editSummary(original, { ...original }), "");
  const updated = { ...original, title: "Another title", photo: "data:image/jpeg", due: day(3) };
  assert.equal(editSummary(original, updated), "Changed title, due date, finding photo.");
});

test("Corrective work, review decisions, verification and reopening persist in order", async () => {
  const site = demo.sites[0];
  const image =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4XmOQq4gCAAGoAPEWDE0ZAAAAAElFTkSuQmCC";
  let record = logNotice(
    { ...demo.notices[0], photo: image },
    "Issuer",
    "Notice raised",
    undefined,
    true,
  );
  function proceed(action, changes = {}, reason) {
    const result = changeNotice({ ...record, ...changes }, action, "Demo user", reason);
    assert.ok(result.record, result.error);
    record = result.record;
  }
  assert.ok(changeNotice(record, "close", "Demo user").error);
  assert.ok(changeNotice({ ...record, resolution: "  " }, "submit", "Demo user").error);
  proceed("start");
  proceed("progress", { resolution: "Work saved", evidence: image });
  proceed("submit");
  assert.ok(changeNotice(record, "close", "Demo user").error);
  proceed("return", {}, "Please clarify");
  assert.equal(record.status, "In progress");
  assert.equal(record.history[0].note, "Please clarify");
  assert.equal(actionFeedback(record).note, "Please clarify");
  proceed("submit", { resolution: "Work updated" });
  assert.equal(actionFeedback(record), undefined);
  const ink = [
    [
      [1, 3],
      [45, 12],
    ],
  ];
  proceed("close", { sign: " Demo Reviewer ", signInk: ink });
  assert.equal(record.status, "Closed");
  assert.equal(record.sign, "Demo Reviewer");
  assert.equal(record.closed, day());
  assert.equal(record.history[0].actor, record.sign);
  const { rows, images, signatures } = noticeReport(record, site);
  assert.deepEqual(signatures["Verified by"], ink);
  assert.ok(rows.some(([, text]) => text.includes("Please clarify")));
  assert.deepEqual(
    images.map((i) => i.caption),
    ["Finding", "Corrective work"],
  );
  const doc = await makePdf("Test notice", rows, undefined, images, signatures);
  assert.ok(doc.getNumberOfPages() >= 3);
  proceed("reopen", {}, "Follow up");
  assert.equal(record.status, "Open");
  assert.equal(record.closed, "");
  assert.equal(record.sign, "");
  assert.equal(record.signInk, undefined);
  assert.equal(record.evidence, image);
  assert.equal(record.resolution, "Work updated");
  assert.equal(actionFeedback(record).note, "Follow up");
  assert.equal(noticeHistory(record).length, 8);
  assert.equal(noticeHistory(demo.notices.at(-1)).length, 2);
});

test("Every site tab is scoped to the selected project, including visits and archived records", () => {
  const visits = [...demo.visits, { ...demo.visits[0], id: "cancelled", cancelled: true }];
  for (const site of demo.sites) {
    const data = siteRecords({ ...demo, visits }, site.id);
    for (const rows of Object.values(data)) assert.ok(rows.every((r) => r.site === site.id));
    for (const kind of Object.keys(modules)) {
      assert.deepEqual(
        data[kind],
        demo.checks.filter((c) => c.site === site.id && c.kind === kind),
      );
    }
    assert.equal(
      data.visits.length,
      demo.visits.filter((v) => v.site === site.id && !v.cancelled).length,
    );
    assert.equal(data.rams.length, demo.rams.filter((r) => r.site === site.id).length);
    assert.equal(data.open.length, data.notices.filter((n) => n.status !== "Closed").length);
    assert.ok(data.open.every((n, i) => !i || data.open[i - 1].due <= n.due));
    assert.equal(sitePerformance(data.inspections, 0).average, average(data.checks));
  }
});

test("The project chart and downloads agree on period boundaries, drafts and unscored data", () => {
  const site = demo.sites[0].id;
  const check = {
    site,
    kind: "inspections",
    date: day(-6),
    answers: [{ mark: 5 }],
  };
  const records = siteRecords(
    {
      checks: [
        check,
        { ...check, date: day(-7) },
        { ...check, draft: true },
        { ...check, answers: [{ mark: -1 }] },
        { ...check, kind: "observations", answers: [{ mark: 0 }] },
        { ...check, kind: "setup", answers: [] },
      ],
      notices: [
        { site, date: day(-6), status: "Open", due: day(-1) },
        { site, date: day(), status: "Closed", due: day(-1) },
      ],
      visits: [],
      rams: [
        { site, date: day(), status: "Approved" },
        { site, date: day(-7), status: "Draft" },
      ],
    },
    site,
  );
  const summary = siteReport(records, 7);
  assert.deepEqual(summary, {
    inspections: 2,
    observations: 1,
    setup: 1,
    score: 50,
    amber: 1,
    red: 1,
    issued: 2,
    open: 1,
    overdue: 1,
    documents: 1,
    approved: 1,
  });
  const chart = sitePerformance(records.inspections, 7);
  assert.equal(chart.average, summary.score);
  assert.equal(chart.points.length, 1);
  assert.equal(siteReport(records, 0).inspections, 3);
  assert.equal(siteReport(siteRecords(demo, "empty"), 0).score, null);
});

test("Creating a site needs no personnel or coordinate fields and validates dates", () => {
  const { team, lat, lng, ...project } = demo.sites[0];
  assert.ok(siteForm.safeParse(project).success);
  assert.equal(siteForm.safeParse({ ...project, end: day(-1, project.start) }).success, false);
  assert.equal(siteForm.safeParse({ ...project, progress: 101 }).success, false);
  const edited = siteForm.parse(demo.sites[0]);
  assert.equal(edited.team, team);
  assert.equal(sitePin(edited), undefined);
  assert.deepEqual(sitePin(demo.sites[0]), { lat, lng });
});

test("Site pins require both coordinates and accept zero and negative longitudes", () => {
  for (const lng of [-0.1, 0, 179]) {
    assert.deepEqual(sitePin({ lat: 0, lng }), { lat: 0, lng });
  }
  for (const bad of [
    {},
    { lat: 5 },
    { lng: 4 },
    { lat: 91, lng: 0 },
    { lat: 0, lng: -181 },
    { lat: NaN, lng: 2 },
  ]) {
    assert.equal(sitePin(bad), undefined);
  }
});

test("The site directory searches addresses, managers and compact postcodes without changing site order", () => {
  const first = demo.sites[0];
  for (const term of [" SE12AX ", "47 mill road", "maya ellis", first.ref]) {
    assert.ok(filterSites(demo.sites, term, "default").includes(first));
  }
  for (const [key, field] of [
    ["name", "name"],
    ["completion", "end"],
    ["progress", "progress"],
  ]) {
    const sorted = filterSites(demo.sites, "", key).map((s) => s[field]);
    assert.deepEqual(sorted, [...sorted].sort(key === "progress" ? (a, b) => b - a : undefined));
  }
  assert.equal(demo.sites[0], first);
});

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
  assert.deepEqual(inspectionStats(answers), {
    answered: 4,
    score: 50,
    red: 1,
    amber: 1,
  });
  const check = {
    ...demo.checks.find((c) => c.kind === "inspections"),
    answers: [{}],
    draft: true,
  };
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
  const answers = [
    ...Array(1359).fill({ mark: 10 }),
    ...Array(15).fill({ mark: 5 }),
    { mark: -1 },
    {},
  ];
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
  for (const k of Object.values(modules))
    assert.ok(!all.some((c) => c.id === nextId(k.prefix, all)));
});
test("Inspection sections preserve every numbered answer and its score", () => {
  for (const record of demo.checks.filter((c) => c.kind === "inspections")) {
    const groups = inspectionSections(record.answers);
    const items = groups.flatMap((g) => g.checks);
    assert.deepEqual(
      items.map((i) => i.name),
      questions("inspections"),
    );
    assert.deepEqual(
      items.map((i) => i.number),
      items.map((_, i) => i + 1),
    );
    assert.deepEqual(
      items.map((i) => i.mark),
      record.answers.map((a) => a.mark),
    );
    const stats = inspectionStats(record.answers);
    for (const key of ["red", "amber", "answered"]) {
      assert.equal(
        groups.reduce((sum, g) => sum + g[key], 0),
        stats[key],
      );
    }
    for (const g of groups) assert.equal(g.score, result(g.checks));
  }
});

test("Inspection detail filters match comments, sections, check numbers and unscored answers", () => {
  const answers = questions("inspections").map(() => ({}));
  answers[0] = { mark: 0, note: "Missing sink" };
  answers[1] = { mark: -1 };
  answers[13] = { mark: 5, note: "Review rota", photo: "example" };
  answers[62] = { mark: 10 };
  const sections = inspectionSections(answers);
  const found = (filter, search = "") =>
    matchChecks(sections, search, filter).flatMap((g) => g.visible.map((i) => i.number));
  assert.deepEqual(found("Findings"), [1, 14]);
  assert.deepEqual(found("Findings", "rota MANAGEMENT"), [14]);
  assert.deepEqual(found("Red", "sink"), [1]);
  assert.deepEqual(found("Amber", "01"), []);
  assert.deepEqual(found("All checks", "control measures 63"), [63]);
  assert.deepEqual(found("N/A"), [2]);
  assert.deepEqual(found("With photos"), [14]);
  assert.deepEqual(found("Green"), [63]);
  assert.equal(found("Unanswered").length, 59);
  assert.equal(sections[2].score, null);
  assert.equal(sections[0].score, 0);
});

test("Inspection export includes the full record, signatures, notice status and numbered photos", async () => {
  const notice = demo.notices.find((n) => n.linked.startsWith("INS-"));
  const record = demo.checks.find((c) => c.id === notice.linked);
  const site = demo.sites.find((s) => s.id === record.site);
  const photo =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4XmOQq4gCAAGoAPEWDE0ZAAAAAElFTkSuQmCC";
  const answers = record.answers.map((a, i) =>
    i === 13 ? { mark: 0, photo, note: "Test evidence" } : a,
  );
  const { rows, images } = inspectionReport({ ...record, answers, photo }, site, [notice]);
  assert.equal(rows.filter(([, value]) => value.startsWith("Section score")).length, 4);
  assert.equal(rows.filter(([key]) => /^\d+\. /.test(key)).length, 63 + 4);
  assert.deepEqual(
    images.map((i) => i.caption),
    ["14. Site responsibilities", "Visit evidence"],
  );
  assert.ok(
    rows.some(
      ([key, value]) =>
        key === "14. Site responsibilities" && value.includes("Test evidence\nPhoto 1"),
    ),
  );
  assert.ok(
    rows.some(([key, value]) => key.includes(notice.status) && value.includes(notice.title)),
  );
  assert.ok(rows.some(([key, value]) => key === "SHEQ representative" && value === record.sign));
  const doc = await makePdf("Inspection " + record.id, rows, undefined, images);
  const bytes = Buffer.from(doc.output("arraybuffer"));
  assert.ok(
    bytes.includes("Photo 1") && bytes.includes("Photo 2") && bytes.includes("Visit evidence"),
  );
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

test("Observation lists isolate sites and combine severity with the same CDM category", () => {
  const find = (filters, sites = demo.sites) =>
    registerRows(demo.checks, sites, { ...emptyFilters, ...filters }, "observations");
  const rows = find({});
  assert.equal(rows.length, demo.checks.filter((c) => c.kind === "observations").length);
  assert.ok(rows.every((r) => r.record.kind === "observations"));
  const { record, site, findings } = rows.find((r) => r.red && r.amber);
  const filters = {
    search: record.id + " " + site.name,
    inspector: record.by,
    finding: "red",
    topic: findings[0].name,
  };
  assert.equal(find(filters)[0].record.id, record.id);
  const amber = find({ ...filters, topic: findings[1].name, finding: "amber" })[0];
  assert.equal(amber.findings[0].name, findings[1].name);
  assert.equal(amber.red, 1);
  assert.deepEqual(find({ ...filters, topic: findings[1].name }), []);
  assert.deepEqual(
    find(
      filters,
      demo.sites.filter((s) => s.id !== site.id),
    ),
    [],
  );
  assert.deepEqual(find({ ...filters, inspector: "Unknown person" }), []);
  assert.ok(
    find({ search: record.answers.find((a) => a.mark === 0).note }).some(
      (r) => r.record.id === record.id,
    ),
  );
  assert.ok(find({ days: 7 }).every((r) => within(r.record.date, 7)));
  assert.ok(find({ finding: "none" }).every((r) => !r.record.draft && !r.findings.length));
});

test("All seven observation answers retain CDM numbering, draft validation and sign-offs", () => {
  const draft = demo.checks.find((c) => c.kind === "observations" && c.draft);
  assert.equal(inspectionIssue(draft, true), undefined);
  assert.equal(inspectionIssue(draft, false).field, "answer-4");
  const answers = [10, 5, 10, 0, 10, 10, 10].map((mark) => ({ mark }));
  const sections = inspectionSections(answers, draft.kind);
  assert.equal(sections.length, 1);
  assert.equal(sections[0].title, "CDM compliance");
  assert.deepEqual(
    sections[0].checks.map((c) => c.name),
    questions("observations"),
  );
  assert.deepEqual(
    matchChecks(sections, "", "Findings")[0].visible.map((c) => c.number),
    [2, 4],
  );
  assert.deepEqual(inspectionStats(answers), {
    score: 79,
    answered: 7,
    red: 1,
    amber: 1,
  });
  assert.deepEqual([10, 5, 0, undefined].map(observationLabel), [
    "Yes",
    "No · Amber",
    "No · Red",
    "Unanswered",
  ]);
  const filled = { ...draft, answers, sign: "Demo representative" };
  assert.equal(inspectionIssue(filled, false).field, "manager");
  assert.equal(inspectionIssue({ ...filled, manager: "Demo manager" }, false), undefined);
  assert.match(inspectionIssue({ ...draft, by: " " }, true).message, /observer/);
});

test("Observation PDF uses CDM checks, issue photos, linked notices and both signatures", async () => {
  const record = demo.checks.find((c) => c.kind === "observations" && !c.draft);
  const site = demo.sites.find((s) => s.id === record.site);
  const strokes = [
    [
      [30, 45],
      [60, 120],
    ],
  ];
  const answers = record.answers.map((a, i) =>
    i === 5 ? { mark: 0, note: "Example issue", photo: "example" } : a,
  );
  const notice = {
    ...demo.notices[0],
    site: site.id,
    linked: record.id,
    sourceCheck: 6,
  };
  const { rows, images, signatures } = inspectionReport(
    { ...record, answers, signInk: strokes, managerInk: strokes },
    site,
    [notice],
  );
  assert.deepEqual(images, [{ src: "example", caption: "6. COSHH" }]);
  assert.ok(
    rows.some(([k, v]) => k === "6. COSHH" && v === "No · Red · 0\nExample issue\nPhoto 1"),
  );
  assert.ok(rows.some(([k, v]) => k.includes(notice.id) && v.includes(notice.title)));
  assert.deepEqual(Object.keys(signatures), ["SHEQ representative", "Site management"]);
  const doc = await makePdf("Observation " + record.id, rows, undefined, [], signatures);
  const bytes = Buffer.from(doc.output("arraybuffer"));
  assert.ok(bytes.includes("CDM compliance") && bytes.includes("Safe working conditions"));
  assert.ok(!bytes.includes("Statutory compliance"));
});
test("Drafts accept unfinished work and final submission identifies the first missing item", () => {
  const complete = demo.checks.find((c) => c.kind === "inspections" && !c.draft);
  const pending = {
    ...complete,
    sign: "",
    manager: "",
    answers: complete.answers.map((a, i) => (i === 14 || i === 55 ? {} : a)),
  };
  assert.equal(inspectionIssue(pending, true), undefined);
  assert.equal(inspectionIssue(pending, false).field, "answer-14");
  pending.answers[14] = { mark: -1 };
  assert.equal(inspectionIssue(pending, false).field, "answer-55");
  pending.answers[55] = { mark: 0 };
  assert.equal(inspectionIssue(pending, false).field, "sign");
  assert.equal(inspectionIssue({ ...complete, manager: "  " }, false).field, "manager");
  assert.equal(inspectionIssue({ ...complete, by: " " }, true).field, "by");
  assert.equal(inspectionIssue({ ...complete, lead: "" }, false).field, "lead");
  assert.equal(inspectionIssue({ ...complete, date: day(1) }, true).field, "date");
  assert.equal(inspectionIssue(complete, false), undefined);
});
test("Pointer positions scale between phone and desktop and stay inside the signature box", () => {
  const small = { left: 10, top: 50, width: 250, height: 100 };
  assert.deepEqual(padPoint(135, 100, small), [300, 120]);
  assert.deepEqual(padPoint(260, 150, { ...small, width: 500, height: 200 }), [300, 120]);
  assert.deepEqual(padPoint(-5, 300, small), [0, 240]);
});
test("Independent signatures survive storage and both appear as vector strokes in the inspection PDF", async () => {
  const complete = demo.checks.find((c) => c.kind === "inspections" && !c.draft);
  const site = demo.sites.find((s) => s.id === complete.site);
  const signInk = [
    [
      [45, 60],
      [180, 130],
      [268, 100],
    ],
    [
      [90, 200],
      [345, 196],
    ],
  ];
  const managerInk = [
    [
      [11, 75],
      [300, 90],
      [410, 175],
    ],
  ];
  const saved = JSON.parse(JSON.stringify({ ...complete, signInk, managerInk }));
  assert.equal(inspectionIssue(saved, false), undefined);
  const { rows, signatures } = inspectionReport(saved, site, []);
  assert.deepEqual(signatures, {
    "SHEQ representative": signInk,
    "Site management": managerInk,
  });
  const doc = await makePdf("Signed inspection", rows, undefined, [], signatures);
  const body = doc.output();
  assert.equal((body.match(/1 J\n1 j\n/g) || []).length, 2);
  assert.deepEqual(inspectionReport({ ...saved, signInk: [] }, site, []).signatures, {
    "Site management": managerInk,
  });
  assert.deepEqual(inspectionReport(complete, site, []).signatures, {});
});
test("Period boundaries and verified closure", () => {
  assert.equal(within(day(-29), 30), true);
  assert.equal(within(day(-30), 30), false);
  assert.equal(day(1, "2024-02-28"), "2024-02-29");
  const before = demo.notices.filter(overdue);
  const changed = update(demo.notices, {
    ...before[0],
    status: "Closed",
    closed: day(),
  });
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
  assert.ok(bytes.includes("(SHEQ)"));
  assert.ok(bytes.includes("NOT FOR SITE USE"));
  assert.ok(bytes.includes("Welfare arrangements"));
  assert.ok(bytes.includes("Supervision"));
});
