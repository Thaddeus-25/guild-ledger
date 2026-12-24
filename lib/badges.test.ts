import { describe, expect, it } from "vitest";
import { badgesFor, longestStreak } from "./badges";
import { createStarterData } from "./starterData";
import type { SaveFile, Transaction } from "./types";

function entry(id: string, date: string): Transaction {
  return { id, type: "expense", amountCents: 100, date, categoryId: "tavern" };
}

function earned(data: SaveFile): string[] {
  return badgesFor(data)
    .filter((badge) => badge.earned)
    .map((badge) => badge.id);
}

describe("longestStreak", () => {
  it("is 0 with no days and 1 with scattered days", () => {
    expect(longestStreak([])).toBe(0);
    expect(longestStreak(["2026-10-01", "2026-10-05"])).toBe(1);
  });

  it("counts days in a row, in any order, ignoring repeats", () => {
    expect(longestStreak(["2026-10-03", "2026-10-01", "2026-10-02", "2026-10-02", "2026-10-09"])).toBe(3);
  });

  it("carries on across a month end and a year end", () => {
    expect(longestStreak(["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"])).toBe(4);
    expect(longestStreak(["2028-02-28", "2028-02-29", "2028-03-01"])).toBe(3); // leap year
  });
});

describe("badgesFor", () => {
  const fresh = createStarterData();

  it("lists every badge, none earned on a fresh ledger", () => {
    expect(badgesFor(fresh)).toHaveLength(8);
    expect(earned(fresh)).toEqual([]);
  });

  it("gives every badge its own id", () => {
    const ids = badgesFor(fresh).map((badge) => badge.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("marks the first entry, then the hundredth", () => {
    expect(earned({ ...fresh, transactions: [entry("a", "2026-10-01")] })).toEqual(["first-entry"]);
    const hundred = Array.from({ length: 100 }, (_, i) => entry(`t${i}`, "2026-10-01"));
    expect(earned({ ...fresh, transactions: hundred })).toEqual(["first-entry", "hundred-entries"]);
  });

  it("marks seven Logbook days in a row, but not six", () => {
    const days = ["01", "02", "03", "04", "05", "06", "07"].map((d) => `2026-10-${d}`);
    expect(earned({ ...fresh, logbookDays: days })).toEqual(["week-streak"]);
    expect(earned({ ...fresh, logbookDays: days.slice(1) })).toEqual([]);
  });

  it("marks entries in twelve different months", () => {
    const year = Array.from({ length: 12 }, (_, i) =>
      entry(`m${i}`, `2026-${String(i + 1).padStart(2, "0")}-15`),
    );
    expect(earned({ ...fresh, transactions: year })).toContain("twelve-months");
    expect(earned({ ...fresh, transactions: year.slice(1) })).not.toContain("twelve-months");
  });

  it("marks a pouch limit, whether usual or for one month", () => {
    const usual = fresh.categories.map((c) => (c.id === "tavern" ? { ...c, monthlyLimitCents: 5000 } : c));
    const oneMonth = fresh.categories.map((c) =>
      c.id === "tavern" ? { ...c, monthLimits: { "2026-12": 5000 } } : c,
    );
    expect(earned({ ...fresh, categories: usual })).toEqual(["limit-set"]);
    expect(earned({ ...fresh, categories: oneMonth })).toEqual(["limit-set"]);
  });

  it("marks a repeating entry, a quest, and a quest filled to its goal", () => {
    const rule = {
      id: "r1",
      type: "expense" as const,
      amountCents: 100,
      categoryId: "tavern",
      every: "month" as const,
      startDate: "2026-10-01",
      nextDate: "2026-11-01",
    };
    expect(earned({ ...fresh, recurring: [rule] })).toEqual(["repeating"]);

    const quest = { id: "q1", name: "New boots", icon: "boot" as const, targetCents: 5000, savedCents: 100 };
    expect(earned({ ...fresh, quests: [quest] })).toEqual(["quest-started"]);
    expect(earned({ ...fresh, quests: [{ ...quest, savedCents: 5000 }] })).toEqual([
      "quest-started",
      "quest-complete",
    ]);
  });
});
