import { dateKey, day, fmt } from "./store";

export type ReportRange = { from: string; to: string };
export const monthOptions = [1, 3, 6] as const;
export const dayOptions = [7, 30, 90, 365];
export function daysRange(days: number, items: { date: string }[]): ReportRange {
  const to = day();
  const from = days
    ? day(1 - days)
    : items.reduce((first, item) => (item.date && item.date < first ? item.date : first), to);
  return { from, to };
}
export type ReportMonths = (typeof monthOptions)[number];

export function validDate(value: string) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    value >= "0001-01-01" &&
    dateKey(new Date(value + "T12:00:00")) === value
  );
}

export function rangeError({ from, to }: ReportRange, today = day()) {
  if (!validDate(from) || !validDate(to)) return "Choose both a start and an end date.";
  if (from > to) return "The end date must be on or after the start date.";
  if (to > today) return "Choose dates up to and including today.";
  return "";
}

export function shiftMonth(key: string, count: number) {
  const d = new Date(key + "-01T12:00:00");
  d.setMonth(d.getMonth() + count);
  return dateKey(d).slice(0, 7);
}
export function monthEnd(key: string) {
  return day(-1, shiftMonth(key, 1) + "-01");
}
export function monthName(key: string) {
  return new Date(key + "-01T12:00:00").toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
  });
}

// Match JAG's inclusive rolling periods and clamp the start to a real calendar day.
export function rollingRange(months: ReportMonths, to = day()): ReportRange {
  const key = shiftMonth(to.slice(0, 7), -months);
  const target = key + to.slice(7);
  const end = monthEnd(key);
  return { from: target > end ? end : target, to };
}
export function inRange(date: string, { from, to }: ReportRange) {
  return date >= from && date <= to;
}
export function rangeLabel({ from, to }: ReportRange) {
  return fmt(from) + " – " + fmt(to);
}
export function rangeQuery({ from, to }: ReportRange) {
  return "?from=" + from + "&to=" + to;
}
export function initialRange(
  params: { get: (key: string) => string | null },
  fallback: ReportRange,
) {
  const requested = { from: params.get("from") || "", to: params.get("to") || "" };
  return rangeError(requested) ? fallback : requested;
}

export function monthGrid(key: string) {
  const first = key + "-01";
  const offset = (new Date(first + "T12:00:00").getDay() + 6) % 7;
  return Array.from({ length: 42 }, (_, index) => day(index - offset, first));
}

export function pickDay(current: ReportRange, iso: string): ReportRange {
  if (!current.from || current.to) return { from: iso, to: "" };
  return iso < current.from ? { from: iso, to: current.from } : { from: current.from, to: iso };
}
