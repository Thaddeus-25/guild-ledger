import { describe, expect, it } from "vitest";
import { barWidthPercent, monthSummary, monthTrend, spendingByPouch, trendMaxCents } from "./report";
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

describe("monthSummary", () => {
  it("is empty for a month with no entries", () => {
    expect(monthSummary(categories, entries, "2026-01")).toEqual([]);
  });

  it("sums up the month in plain sentences", () => {
    expect(monthSummary(categories, entries, "2026-10")).toEqual([
      "5 entries were recorded.",
      "$2,000.00 came in and $1,000.00 went out, leaving $1,000.00.",
      "The most gold went to Lodging: $800.00 (80% of spending).",
      "The largest single expense was $800.00 in Lodging on Oct 3.",
      "Spending was $901.00 more than in September 2026.",
    ]);
  });

  it("says when more went out than came in, and includes the note", () => {
    const month = [
      entry("2026-03-01", "wages", 1000, "income"),
      { ...entry("2026-03-02", "tavern", 2500), note: "Feast" },
    ];
    expect(monthSummary(categories, month, "2026-03")).toEqual([
      "2 entries were recorded.",
      "$10.00 came in and $25.00 went out, $15.00 more than came in.",
      "The most gold went to Tavern: $25.00 (100% of spending).",
      "The largest single expense was $25.00 in Tavern on Mar 2 (Feast).",
    ]);
  });

  it("leaves out the spending lines for an income-only month", () => {
    expect(monthSummary(categories, [entry("2026-04-01", "wages", 500, "income")], "2026-04")).toEqual([
      "1 entry was recorded.",
      "$5.00 came in and $0.00 went out, leaving $5.00.",
    ]);
  });

  it("compares with a month before that spent the same or more", () => {
    const two = [entry("2026-05-01", "tavern", 1000), entry("2026-06-01", "tavern", 1000)];
    expect(monthSummary(categories, two, "2026-06").at(-1)).toBe("Spending was the same as in May 2026.");
    const less = [entry("2026-05-01", "tavern", 3000), entry("2026-06-01", "tavern", 1000)];
    expect(monthSummary(categories, less, "2026-06").at(-1)).toBe(
      "Spending was $20.00 less than in May 2026.",
    );
  });

  it("counts the pouch limits that held, using that month's own limit", () => {
    const limited = categories.map((c) => {
      if (c.id === "tavern") return { ...c, monthlyLimitCents: 2000 };
      if (c.id === "lodging") return { ...c, monthlyLimitCents: 50000, monthLimits: { "2026-10": 90000 } };
      return c;
    });
    expect(monthSummary(limited, entries, "2026-10").at(-1)).toBe(
      "1 of 2 pouch limits held. Past the limit: Tavern (by $30.00).",
    );
  });
});
