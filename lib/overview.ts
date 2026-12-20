import { otherCategories, within, type Check, type Notice, type CategorySummary } from "./store";

type Marks = Pick<CategorySummary, "green" | "amber" | "red">;
type CategoryRow = {
  category: CategorySummary["category"] | "Health & Safety" | "Scaffold" | "Non-compliance notices";
  count: number;
  marks?: Marks;
};

function measure(label: string, count: number, reference: number, tone: string) {
  return { label, count, reference, tone, percent: Math.round((count * 1000) / reference) / 10 };
}

// The caller supplies records for the same site selection as the rest of the dashboard.
export function overview(
  checks: Check[],
  notices: Notice[],
  summaries: CategorySummary[],
  days: number,
) {
  const completed = checks.filter((c) => !c.draft && within(c.date, days));
  const issued = notices.filter((n) => within(n.date, days)).length;
  const marks = { green: 0, amber: 0, red: 0 };
  for (const check of completed) {
    for (const { mark } of check.answers) {
      if (mark === 10) marks.green++;
      if (mark === 5) marks.amber++;
      if (mark === 0) marks.red++;
    }
  }
  const rows: CategoryRow[] = [{ category: "Health & Safety", count: completed.length, marks }];
  let amber = marks.amber,
    red = marks.red;
  for (const category of otherCategories) {
    const totals = { green: 0, amber: 0, red: 0 };
    let count = 0;
    for (const record of summaries) {
      if (record.category !== category || !within(record.date, days)) continue;
      count += record.count;
      totals.green += record.green;
      totals.amber += record.amber;
      totals.red += record.red;
    }
    amber += totals.amber;
    red += totals.red;
    rows.push({ category, count, marks: totals });
  }
  // These two categories only have record counts on the original dashboard.
  rows.push({ category: "Scaffold", count: 0 }, { category: "Non-compliance notices", count: issued });
  return {
    rows,
    measures: [
      measure("Amber marks", amber, 750, "amber"),
      measure("Red marks", red, 70, "red"),
      measure("Non-compliance notices", issued, 10, "pink"),
    ],
  };
}
