import { describe, expect, it } from "vitest";
import {
  budgetBarText,
  budgetStatus,
  filledSegments,
  limitFor,
  limitHint,
  limitText,
  monthTotals,
  monthTransactions,
  pouchLeftText,
  pouchUsage,
  unlimitedSpending,
  withMonthLimit,
} from "./budget";
import { createStarterData } from "./starterData";
import type { Category, EntryType, Transaction } from "./types";

let nextId = 0;
function entry(type: EntryType, cents: number, date: string, categoryId: string): Transaction {
  nextId += 1;
  return { id: `t${nextId}`, type, amountCents: cents, date, categoryId };
}

// Starter pouches, with a $100 limit on Provisions.
const pouches: Category[] = createStarterData().categories.map((c) =>
  c.id === "provisions" ? { ...c, monthlyLimitCents: 10000 } : c,
);

describe("budgetStatus", () => {
  it("is 'under' below 80% of the limit", () => {
    expect(budgetStatus(0, 100)).toBe("under");
    expect(budgetStatus(79, 100)).toBe("under");
  });

  it("is 'near' from 80% up to just under the limit", () => {
    expect(budgetStatus(80, 100)).toBe("near");
    expect(budgetStatus(99, 100)).toBe("near");
  });

  it("is 'at' exactly on the limit and 'over' past it", () => {
    expect(budgetStatus(100, 100)).toBe("at");
    expect(budgetStatus(101, 100)).toBe("over");
  });
});

describe("monthTotals", () => {
  const transactions = [
    entry("expense", 4200, "2026-09-30", "tavern"), // September
    entry("income", 250000, "2026-10-01", "wages"), // first day of October
    entry("expense", 1999, "2026-10-31", "provisions"), // last day of October
    entry("expense", 500, "2026-11-01", "travel"), // November
  ];

  it("counts only the chosen month, including its first and last days", () => {
    expect(monthTotals(transactions, "2026-10")).toEqual({
      incomeCents: 250000,
      expenseCents: 1999,
      remainingCents: 248001,
    });
    expect(monthTransactions(transactions, "2026-10")).toHaveLength(2);
  });

  it("goes negative when more is spent than earned", () => {
    const tight = [
      entry("income", 1000, "2026-10-01", "wages"),
      entry("expense", 1500, "2026-10-02", "lodging"),
    ];
    expect(monthTotals(tight, "2026-10").remainingCents).toBe(-500);
  });
});

describe("pouchUsage", () => {
  it("adds up a pouch's expenses for the month, ignoring income and other months", () => {
    const transactions = [
      entry("expense", 3000, "2026-10-03", "provisions"),
      entry("expense", 1500, "2026-10-20", "provisions"),
      entry("expense", 9999, "2026-09-15", "provisions"), // other month
      entry("income", 50000, "2026-10-01", "wages"), // income
    ];
    expect(pouchUsage(pouches, transactions, "2026-10")).toEqual([
      {
        category: pouches.find((c) => c.id === "provisions"),
        spentCents: 4500,
        limitCents: 10000,
        leftCents: 5500,
        percent: 0.45,
        status: "under",
      },
    ]);
  });

  it("shows how far over the limit a pouch is", () => {
    const transactions = [entry("expense", 11240, "2026-10-03", "provisions")];
    const [provisions] = pouchUsage(pouches, transactions, "2026-10");
    expect(provisions.leftCents).toBe(-1240);
    expect(provisions.status).toBe("over");
  });
});

describe("unlimitedSpending", () => {
  it("lists expense pouches without a limit, even with nothing spent", () => {
    const transactions = [entry("expense", 875, "2026-10-29", "tavern")];
    const result = unlimitedSpending(pouches, transactions, "2026-10");

    expect(result.map((r) => r.category.id)).toEqual([
      "lodging",
      "travel",
      "tavern",
      "supplies",
      "other",
    ]);
    expect(result.find((r) => r.category.id === "tavern")?.spentCents).toBe(875);
    expect(result.find((r) => r.category.id === "travel")?.spentCents).toBe(0);
  });
});

describe("filledSegments", () => {
  it("fills 10 segments in proportion, rounding to the nearest one", () => {
    expect(filledSegments(0, 10000)).toBe(0);
    expect(filledSegments(4500, 10000)).toBe(5); // 4.5 rounds up
    expect(filledSegments(8000, 10000)).toBe(8);
    expect(filledSegments(10000, 10000)).toBe(10);
  });

  it("never fills more than 10, even when over the limit", () => {
    expect(filledSegments(11240, 10000)).toBe(10);
  });
});

describe("budgetBarText", () => {
  function usageFor(spentCents: number) {
    const transactions = spentCents > 0 ? [entry("expense", spentCents, "2026-10-03", "provisions")] : [];
    return pouchUsage(pouches, transactions, "2026-10")[0];
  }

  it("spells out spent, limit and what's left", () => {
    expect(budgetBarText(usageFor(4500))).toBe("$45.00 of $100.00 used · $55.00 left");
    expect(budgetBarText(usageFor(10000))).toBe("$100.00 of $100.00 used · $0.00 left");
  });

  it("says how far over, without a minus sign", () => {
    expect(budgetBarText(usageFor(11240))).toBe("Over by $12.40");
  });
});

describe("pouchLeftText", () => {
  const provisions = pouches.find((c) => c.id === "provisions")!; // $100 limit
  const tavern = pouches.find((c) => c.id === "tavern")!; // no limit
  const wages = pouches.find((c) => c.id === "wages")!; // income

  it("says how much is left this month", () => {
    const entries = [entry("expense", 8800, "2026-10-03", "provisions"), entry("expense", 5000, "2026-09-03", "provisions")];
    expect(pouchLeftText(provisions, entries, "2026-10")).toEqual({ text: "$12.00 left", tone: "good" });
  });

  it("says $0.00 left exactly at the limit", () => {
    const entries = [entry("expense", 10000, "2026-10-03", "provisions")];
    expect(pouchLeftText(provisions, entries, "2026-10")).toEqual({ text: "$0.00 left", tone: "at" });
  });

  it("says how much over, calmly", () => {
    const entries = [entry("expense", 10500, "2026-10-03", "provisions")];
    expect(pouchLeftText(provisions, entries, "2026-10")).toEqual({ text: "$5.00 over", tone: "over" });
  });

  it("says no limit for an expense pouch without one", () => {
    expect(pouchLeftText(tavern, [], "2026-10")).toEqual({ text: "no limit", tone: "none" });
  });

  it("says nothing for an income pouch", () => {
    expect(pouchLeftText(wages, [], "2026-10")).toBeNull();
  });
});

describe("limits for single months", () => {
  const provisions = pouches.find((c) => c.id === "provisions") as Category;
  const tavern = pouches.find((c) => c.id === "tavern") as Category;
  // $100 usually, $300 in December; Tavern has a limit in December only.
  const festive: Category[] = pouches.map((c) => {
    if (c.id === "provisions") return { ...c, monthLimits: { "2026-12": 30000 } };
    if (c.id === "tavern") return { ...c, monthLimits: { "2026-12": 5000 } };
    return c;
  });
  const festiveProvisions = festive.find((c) => c.id === "provisions") as Category;
  const festiveTavern = festive.find((c) => c.id === "tavern") as Category;

  it("uses the month's own limit, and the usual one in other months", () => {
    expect(limitFor(festiveProvisions, "2026-12")).toBe(30000);
    expect(limitFor(festiveProvisions, "2026-11")).toBe(10000);
    expect(limitFor(festiveTavern, "2026-12")).toBe(5000);
    expect(limitFor(festiveTavern, "2026-11")).toBeUndefined();
  });

  it("tracks a pouch on the Guild Hall only in the months it has a limit", () => {
    const december = pouchUsage(festive, [entry("expense", 6000, "2026-12-05", "tavern")], "2026-12");
    expect(december.map((u) => [u.category.id, u.limitCents, u.status])).toEqual([
      ["provisions", 30000, "under"],
      ["tavern", 5000, "over"],
    ]);
    expect(pouchUsage(festive, [], "2026-11").map((u) => u.category.id)).toEqual(["provisions"]);
    expect(unlimitedSpending(festive, [], "2026-12").map((u) => u.category.id)).not.toContain("tavern");
    expect(unlimitedSpending(festive, [], "2026-11").map((u) => u.category.id)).toContain("tavern");
  });

  it("shows what's left against the month's own limit in the pouch picker", () => {
    expect(pouchLeftText(festiveProvisions, [], "2026-12")?.text).toBe("$300.00 left");
    expect(pouchLeftText(festiveProvisions, [], "2026-11")?.text).toBe("$100.00 left");
  });

  it("sets and clears a month without touching the others", () => {
    expect(withMonthLimit(undefined, "2026-12", 30000)).toEqual({ "2026-12": 30000 });
    const two = { "2026-12": 30000, "2027-01": 8000 };
    expect(withMonthLimit(two, "2026-12", undefined)).toEqual({ "2027-01": 8000 });
    expect(withMonthLimit({ "2026-12": 30000 }, "2026-12", undefined)).toBeUndefined();
    expect(two).toEqual({ "2026-12": 30000, "2027-01": 8000 }); // not changed in place
  });

  it("describes a pouch's limit for the month being viewed", () => {
    expect(limitText(provisions, "2026-12")).toBe("Limit $100.00 / month");
    expect(limitText(tavern, "2026-12")).toBe("No limit");
    expect(limitText(festiveProvisions, "2026-12")).toBe("Limit $300.00 in December 2026 (usually $100.00)");
    expect(limitText(festiveProvisions, "2026-11")).toBe("Limit $100.00 / month");
    expect(limitText(festiveTavern, "2026-12")).toBe("Limit $50.00 in December 2026 (no limit other months)");
  });
});

describe("limitHint", () => {
  const provisions = pouches.find((c) => c.id === "provisions") as Category;
  const wages = pouches.find((c) => c.id === "wages") as Category;
  const tavern = pouches.find((c) => c.id === "tavern") as Category;
  const spent = [entry("expense", 6000, "2026-10-02", "provisions")]; // $60 of $100

  it("says nothing for income, a pouch with no limit, or plenty of room", () => {
    expect(limitHint(wages, spent, "2026-10", 5000)).toBeNull();
    expect(limitHint(tavern, spent, "2026-10", 5000)).toBeNull();
    expect(limitHint(provisions, spent, "2026-10", 1000)).toBeNull();
  });

  it("says what's left when the entry brings the pouch near its limit", () => {
    expect(limitHint(provisions, spent, "2026-10", 2500)).toBe(
      "With this entry, Provisions will have $15.00 left of its $100.00 limit for October 2026.",
    );
  });

  it("says when the entry lands exactly on the limit or goes past it", () => {
    expect(limitHint(provisions, spent, "2026-10", 4000)).toBe(
      "With this entry, Provisions will be exactly at its $100.00 limit for October 2026.",
    );
    expect(limitHint(provisions, spent, "2026-10", 5250)).toBe(
      "With this entry, Provisions will be $12.50 past its $100.00 limit for October 2026.",
    );
  });

  it("only counts the entry's own month, and that month's own limit", () => {
    expect(limitHint(provisions, spent, "2026-11", 2500)).toBeNull();
    const tightNovember = { ...provisions, monthLimits: { "2026-11": 2000 } };
    expect(limitHint(tightNovember, spent, "2026-11", 2500)).toBe(
      "With this entry, Provisions will be $5.00 past its $20.00 limit for November 2026.",
    );
  });

  it("doesn't count the entry being edited twice", () => {
    expect(limitHint(provisions, spent, "2026-10", 7000, spent[0].id)).toBeNull();
  });
});
