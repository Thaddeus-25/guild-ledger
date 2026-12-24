import { describe, expect, it } from "vitest";
import { barWidthPercent, monthTrend, spendingByPouch, trendMaxCents } from "./report";
import { createStarterData } from "./starterData";
import type { Transaction } from "./types";

const { categories } = createStarterData();

let nextId = 0;
function entry(date: string, categoryId: string, amountCents: number, type: "income" | "expense" = "expense"): Transaction {
  return { id: `t${nextId++}`, type, amountCents, date, categoryId };
}

const entries = [
  entry("2026-10-01", "wages", 200000, "income"),
  entry("2026-10-02", "tavern", 2500),
  entry("2026-10-03", "lodging", 80000),
  entry("2026-10-09", "tavern", 2500),
  entry("2026-10-20", "provisions", 15000),
  entry("2026-09-15", "travel", 9900),
  entry("2026-09-01", "wages", 180000, "income"),
];

describe("spendingByPouch", () => {
  it("adds up each pouch's spending for the month, biggest first", () => {
    const result = spendingByPouch(categories, entries, "2026-10");
    expect(result.map((r) => [r.category.id, r.spentCents, r.percent])).toEqual([
      ["lodging", 80000, 80],
      ["provisions", 15000, 15],
      ["tavern", 5000, 5],
    ]);
  });

  it("leaves out income and pouches with no spending", () => {
    const ids = spendingByPouch(categories, entries, "2026-10").map((r) => r.category.id);
    expect(ids).not.toContain("wages");
    expect(ids).not.toContain("travel");
  });

  it("is empty for a month with no expenses", () => {
    expect(spendingByPouch(categories, entries, "2026-08")).toEqual([]);
  });
});

describe("monthTrend", () => {
  it("gives income and spending for the months up to the chosen one, oldest first", () => {
    expect(monthTrend(entries, "2026-10", 3)).toEqual([
      { month: "2026-08", incomeCents: 0, expenseCents: 0 },
      { month: "2026-09", incomeCents: 180000, expenseCents: 9900 },
      { month: "2026-10", incomeCents: 200000, expenseCents: 100000 },
    ]);
  });

  it("covers six months by default, across a year boundary", () => {
    const months = monthTrend(entries, "2027-02").map((p) => p.month);
    expect(months).toEqual(["2026-09", "2026-10", "2026-11", "2026-12", "2027-01", "2027-02"]);
  });
});

describe("trendMaxCents", () => {
  it("finds the biggest income or spending across the months", () => {
    expect(trendMaxCents(monthTrend(entries, "2026-10", 3))).toBe(200000);
  });

  it("is 0 when there's nothing at all", () => {
    expect(trendMaxCents(monthTrend([], "2026-10"))).toBe(0);
    expect(trendMaxCents([])).toBe(0);
  });
});

describe("barWidthPercent", () => {
  it("scales a value against the biggest one", () => {
    expect(barWidthPercent(50, 200)).toBe(25);
    expect(barWidthPercent(200, 200)).toBe(100);
  });

  it("keeps a tiny amount visible and an empty one empty", () => {
    expect(barWidthPercent(1, 100000)).toBe(1);
    expect(barWidthPercent(0, 100000)).toBe(0);
    expect(barWidthPercent(5, 0)).toBe(0);
  });
});
