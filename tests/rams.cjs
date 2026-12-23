const test = require("node:test");
const assert = require("node:assert/strict");
const { seed, templates, day } = require("../.checks/store.js");
const { makePdf } = require("../.checks/exports.js");
const {
  missing,
  sectionKeys,
  revision,
  startDocument,
  documentRows,
  filterDocuments,
  blankFilters,
  ramsCsv,
  recordChange,
} = require("../.checks/rams.js");
const { modelStatus, aiDraft, applyDraft, localDraft } = require("../.checks/rams-generator.js");
const demo = seed();
const site = demo.sites[0];
const base = startDocument("RAM-2000", site, "Sam Demo");
const doc = {
  ...base,
  title: "Lobby lighting",
  brief: "A public entrance, delivery via basement",
  contractor: "Demo team",
  conditions: ["Dust & noise"],
};

test("RAMS register and CSV respect the active sites, status, text, date and category", () => {
  const filter = (change) => filterDocuments(demo.rams, demo.sites, { ...blankFilters, ...change });
  assert.equal(filterDocuments(demo.rams, [site], blankFilters).length, 1);
  assert.equal(filter({ days: 7 }).length, 6);
  assert.equal(filter({ site: site.id, status: "Draft" }).length, 0);
  const rows = filter({
    search: site.name.toUpperCase(),
    category: templates[0][0],
    status: "In review",
  });
  assert.equal(rows.length, 1);
  assert.deepEqual(
    ramsCsv(rows).map((row) => row[0]),
    ["Reference", demo.rams[0].id],
  );
  assert.equal(ramsCsv(filter({})).length, demo.rams.length + 1);
});

test("Manual creation allows partial drafts and blocks incomplete review", () => {
  assert.equal(missing(base).length, 5);
  assert.throws(() => recordChange(base, "Draft", "Sam"), /title/);
  assert.equal(recordChange(doc, "Draft", "Sam").date, day());
  assert.throws(() => recordChange(doc, "In review", "Sam"), /five/);
  for (const [i, [title]] of templates.entries()) {
    const preset = startDocument("RAM-2001", site, "Sam", i);
    assert.equal(preset.title, title);
    assert.ok(preset.scope.includes(site.name));
    assert.deepEqual(missing(preset), []);
  }
});

test("Local fallback uses the brief, conditions and project across sections", () => {
  const draft = localDraft(doc, site);
  assert.deepEqual(missing(draft), []);
  assert.ok(draft.scope.includes(site.name) && draft.scope.includes(doc.brief));
  assert.ok(draft.scope.includes(doc.contractor));
  assert.match(draft.risks, /Dust & noise/);
  assert.match(draft.risks, /Existing services/);
  assert.match(draft.method, /service records/);
  assert.match(draft.ppe, /test equipment/);
  assert.ok(draft.emergency.includes(site.lead));
  const roof = localDraft({ ...base, title: "Roof work", brief: "External decoration" }, site);
  assert.match(roof.risks, /Work at height/);
  assert.doesNotMatch(roof.risks, /Hot work/);
  for (const key of sectionKeys) assert.notEqual(roof[key], draft[key]);
  const partial = applyDraft({ ...doc, method: "Manual notes" }, ["ppe"], draft, "Local demo");
  assert.equal(partial.method, "Manual notes");
  assert.equal(partial.ppe, draft.ppe);
  assert.equal(partial.scope, "");
  assert.equal(doc.ppe, "");
});

test("Browser AI gets only brief data, the requested schema and context, and cannot alter status", async () => {
  let destroyed = false;
  const model = {
    availability: async () => "available",
    create: async (options) => {
      assert.ok(options.initialPrompts[0].content.includes("competent reviewer"));
      return {
        prompt: async (input, { responseConstraint }) => {
          const data = JSON.parse(input);
          assert.equal(data.site, site.name);
          assert.equal(data.description, doc.brief);
          assert.equal(data.context.scope, "Retain me");
          assert.deepEqual(responseConstraint.required, ["risks"]);
          assert.ok(!("history" in data));
          return JSON.stringify({
            risks: " Updated risk assessment ",
            status: "Approved",
            sign: "Forged",
            scope: "Replace",
          });
        },
        destroy: () => {
          destroyed = true;
        },
      };
    },
  };
  assert.equal(await modelStatus(model), "available");
  const initial = { ...doc, scope: "Retain me" };
  const result = await aiDraft(
    model,
    initial,
    site,
    ["risks"],
    new AbortController().signal,
    () => {},
  );
  const next = applyDraft(initial, ["risks"], result, "Browser AI");
  assert.equal(next.risks, "Updated risk assessment");
  assert.equal(next.scope, initial.scope);
  assert.equal(next.sign, "");
  assert.equal(next.status, "Draft");
  assert.ok(destroyed);
});

test("No model, cancellation, malformed and missing AI output leave the draft intact", async () => {
  assert.equal(await modelStatus(undefined), "unavailable");
  let closed = 0;
  const model = (output) => ({
    create: async () => ({ prompt: async () => output, destroy: () => closed++ }),
  });
  for (const reply of ["invalid", '{"ppe":""}', '{"ppe":42}', "{}"]) {
    await assert.rejects(
      aiDraft(model(reply), doc, site, ["ppe"], new AbortController().signal, () => {}),
    );
  }
  const cancelled = new AbortController();
  cancelled.abort();
  await assert.rejects(
    aiDraft(model("{}"), doc, site, ["ppe"], cancelled.signal, () => {}),
    { name: "AbortError" },
  );
  assert.equal(closed, 5);
  assert.equal(doc.ppe, "");
});

test("Review decisions, signature, copies, snapshots and PDFs are independent", async () => {
  const draft = applyDraft(doc, sectionKeys, localDraft(doc, site), "Local demo");
  const review = {
    name: "Sample Reviewer",
    ink: [
      [
        [10, 20],
        [30, 40],
      ],
    ],
    note: "Review complete",
  };
  assert.throws(() => recordChange(draft, "Approved", "Sam", review));
  const submitted = recordChange(draft, "In review", "Sam");
  const returned = recordChange(submitted, "Draft", "Sam", { ...review, note: "Check location" });
  assert.match(returned.history[0], /Check location/);
  assert.equal(returned.sign, "");
  assert.throws(
    () => recordChange(submitted, "Approved", "Sam", { ...review, name: "Sam" }),
    /full name/,
  );
  const signed = recordChange(submitted, "Approved", "Sam", review);
  assert.equal(signed.version, 1);
  assert.equal(signed.sign, "Sample Reviewer");
  assert.deepEqual(signed.signInk, review.ink);
  const next = revision(signed);
  assert.equal(next.version, 2);
  assert.deepEqual(next.revisions[0].signInk, review.ink);
  assert.equal(revision(next).revisions.length, 2);
  assert.ok(!("revisions" in next.revisions[0]));
  const copy = startDocument("RAM-2001", site, "Alex", undefined, signed);
  for (const d of [copy, next]) {
    assert.equal(d.signInk, undefined);
    assert.equal(d.sign, "");
    assert.equal(d.status, "Draft");
  }
  assert.equal(copy.history.length, 0);
  assert.equal(copy.revisions, undefined);
  const rows = documentRows(next.revisions[0], site);
  assert.ok(rows.some((row) => row[1] === review.name));
  const pdf = await makePdf(signed.title, rows, undefined, [], { "Reviewed by": review.ink });
  assert.ok(pdf.output("arraybuffer").byteLength > 1000);
});
