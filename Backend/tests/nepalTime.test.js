import test from "node:test";
import assert from "node:assert/strict";
import {
  NEPAL_TZ,
  toNepalDateString,
  nepalDayBounds,
  nepalMonthBounds,
  formatNPR,
  currentNepalAcademicYear,
  normalizeAcademicYear,
  lastNDaysNepal,
} from "../utils/nepalTime.js";

test("NEPAL_TZ defaults to Asia/Kathmandu", () => {
  assert.equal(NEPAL_TZ, "Asia/Kathmandu");
});

test("toNepalDateString rolls over at 00:00 NPT (18:15 UTC)", () => {
  // 2026-12-20 18:14:59 UTC = 2026-12-20 23:59:59 NPT
  assert.equal(toNepalDateString("2026-12-20T18:14:59.000Z"), "2026-12-20");
  // 2026-12-20 18:15:00 UTC = 2026-12-21 00:00:00 NPT
  assert.equal(toNepalDateString("2026-12-20T18:15:00.000Z"), "2026-12-21");
});

test("nepalDayBounds produces exact UTC bounds for UTC+05:45", () => {
  const { dateStr, start, end } = nepalDayBounds("2026-12-21");
  assert.equal(dateStr, "2026-12-21");
  assert.equal(start.toISOString(), "2026-12-20T18:15:00.000Z");
  assert.equal(end.toISOString(), "2026-12-21T18:14:59.999Z");
});

test("nepalMonthBounds includes full last day of the month in Nepal time", () => {
  const { start, end } = nepalMonthBounds(new Date("2026-12-31T10:00:00.000Z"));
  assert.equal(start.toISOString(), "2026-11-30T18:15:00.000Z");
  assert.equal(end.toISOString(), "2026-12-31T18:14:59.999Z");
  // Payment at 2026-12-31 23:30 NPT (17:45 UTC) must fall inside December
  const latePayment = new Date("2026-12-31T17:45:00.000Z");
  assert.ok(latePayment >= start && latePayment <= end);
});

test("formatNPR formats amounts with Rs. and South Asian grouping", () => {
  assert.equal(formatNPR(123456.5), "Rs. 1,23,456.5");
  assert.equal(formatNPR(0), "Rs. 0");
  assert.equal(formatNPR(5000), "Rs. 5,000");
});

test("currentNepalAcademicYear derives single 4-digit BS academic year", () => {
  assert.equal(currentNepalAcademicYear(new Date("2026-12-21T10:00:00Z")), "2083");
  assert.equal(currentNepalAcademicYear(new Date("2026-04-15T10:00:00Z")), "2083");
  assert.equal(currentNepalAcademicYear(new Date("2026-01-15T10:00:00Z")), "2082");
});

test("normalizeAcademicYear strips range suffixes like 2083-84 or 2081-2082", () => {
  assert.equal(normalizeAcademicYear("2083-84"), "2083");
  assert.equal(normalizeAcademicYear("2081-2082"), "2081");
  assert.equal(normalizeAcademicYear(" 2082 "), "2082");
  assert.equal(normalizeAcademicYear("2024-25"), "2024");
});

test("lastNDaysNepal returns N ordered days ending today in NPT", () => {
  const days = lastNDaysNepal(7, new Date("2026-12-21T16:15:00Z"));
  assert.equal(days.length, 7);
  assert.equal(days[0].dateStr, "2026-12-15");
  assert.equal(days[6].dateStr, "2026-12-21");
  assert.equal(days[6].day, "Mon");
});

