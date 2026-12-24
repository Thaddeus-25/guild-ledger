import { describe, expect, it } from "vitest";
import { createStarterData } from "./starterData";
import { parseBackup, savedByNewerApp, validateSaveFile } from "./storage";
import type { Transaction } from "./types";

// Starter data plus one entry, with any fields we want to break.
function saveWithEntry(overrides: Record<string, unknown>): unknown {
  const entry: Transaction = {
    id: "t1",
    type: "expense",
    amountCents: 1250,
    date: "2026-10-29",
    categoryId: "provisions",
  };
  return { ...createStarterData(), transactions: [{ ...entry, ...overrides }] };
}

describe("validateSaveFile", () => {
  const rule = {
    id: "r1",
    type: "expense",
    amountCents: 80000,
    categoryId: "lodging",
    every: "month",
    startDate: "2026-10-01",
    nextDate: "2026-11-01",
  };

  it("reads a version 1 save as version 2 with nothing repeating", () => {
    const old: Record<string, unknown> = { ...createStarterData(), version: 1 };
    delete old.recurring;
    delete old.quests;
    const upgraded = validateSaveFile(old);
    expect(upgraded?.version).toBe(2);
    expect(upgraded?.recurring).toEqual([]);
    expect(upgraded?.quests).toEqual([]);
  });

  it("accepts a repeating entry, and an entry that came from one", () => {
    const save = { ...(saveWithEntry({ recurringId: "r1" }) as object), recurring: [rule] };
    expect(validateSaveFile(save)?.recurring).toEqual([rule]);
  });

  it("accepts limits for single months on expense pouches only", () => {
    const withLimits = (id: string, monthLimits: unknown) => {
      const save = createStarterData();
      return validateSaveFile({
        ...save,
        categories: save.categories.map((c) => (c.id === id ? { ...c, monthLimits } : c)),
      });
    };
    expect(withLimits("tavern", { "2026-12": 5000 })).not.toBeNull();
    expect(withLimits("tavern", {})).not.toBeNull();
    expect(withLimits("tavern", { "2026-13": 5000 })).toBeNull(); // no 13th month
    expect(withLimits("tavern", { december: 5000 })).toBeNull();
    expect(withLimits("tavern", { "2026-12": 0 })).toBeNull();
    expect(withLimits("tavern", [5000])).toBeNull();
    expect(withLimits("wages", { "2026-12": 5000 })).toBeNull(); // an income pouch
  });

  it("accepts quests, and rejects ones with a bad icon or amount", () => {
    const quest = { id: "q1", name: "New cloak", icon: "cloak", targetCents: 50000, savedCents: 0 };
    const withQuest = (overrides: Record<string, unknown>) =>
      validateSaveFile({ ...createStarterData(), quests: [{ ...quest, ...overrides }] });
    expect(withQuest({})?.quests).toEqual([quest]);
    expect(withQuest({ savedCents: 60000 })).not.toBeNull(); // past the goal is fine
    expect(withQuest({ icon: "dragon" })).toBeNull();
    expect(withQuest({ targetCents: 0 })).toBeNull();
    expect(withQuest({ savedCents: -1 })).toBeNull();
    expect(validateSaveFile({ ...createStarterData(), quests: [quest, quest] })).toBeNull();
  });

  it("rejects a repeating entry with a bad rhythm, date or pouch", () => {
    const withRule = (overrides: Record<string, unknown>) =>
      validateSaveFile({ ...createStarterData(), recurring: [{ ...rule, ...overrides }] });
    expect(withRule({})).not.toBeNull();
    expect(withRule({ every: "fortnight" })).toBeNull();
    expect(withRule({ nextDate: "soon" })).toBeNull();
    expect(withRule({ categoryId: "dragon-hoard" })).toBeNull();
    expect(withRule({ categoryId: "wages" })).toBeNull(); // an income pouch
    expect(validateSaveFile({ ...createStarterData(), recurring: [rule, rule] })).toBeNull();
  });

  it("accepts the starter data and a normal entry", () => {
    expect(validateSaveFile(createStarterData())).not.toBeNull();
    expect(validateSaveFile(saveWithEntry({}))).not.toBeNull();
  });

  it("rejects things that aren't a Guild Ledger save", () => {
    expect(validateSaveFile(null)).toBeNull();
    expect(validateSaveFile("x")).toBeNull();
    expect(validateSaveFile({})).toBeNull();
    expect(validateSaveFile({ ...createStarterData(), version: 3 })).toBeNull();
  });

  it("rejects an entry whose pouch doesn't exist", () => {
    expect(validateSaveFile(saveWithEntry({ categoryId: "dragon-hoard" }))).toBeNull();
  });

  it("rejects amounts that aren't whole cents", () => {
    expect(validateSaveFile(saveWithEntry({ amountCents: 12.5 }))).toBeNull();
  });

  it("rejects dates that aren't YYYY-MM-DD", () => {
    expect(validateSaveFile(saveWithEntry({ date: "10/29/2026" }))).toBeNull();
  });

  it("rejects an income entry in an expense pouch", () => {
    expect(validateSaveFile(saveWithEntry({ type: "income" }))).toBeNull();
  });

  it("rejects a note that isn't text", () => {
    expect(validateSaveFile(saveWithEntry({ note: 5 }))).toBeNull();
  });
});

describe("parseBackup", () => {
  it("reads a backup file's text, pretty-printed or not", () => {
    const data = createStarterData();
    expect(parseBackup(JSON.stringify(data))).toEqual(data);
    expect(parseBackup(JSON.stringify(data, null, 2))).toEqual(data);
  });

  it("returns null for text that isn't JSON at all", () => {
    expect(parseBackup("not json")).toBeNull();
    expect(parseBackup("")).toBeNull();
  });

  it("returns null for JSON that isn't a Guild Ledger save", () => {
    expect(parseBackup('{"hello": 1}')).toBeNull();
    expect(parseBackup("[]")).toBeNull();
  });
});

describe("validateSaveFile catches saves the app could never make", () => {
  const starter = createStarterData();
  const bread = { id: "t1", type: "expense", amountCents: 1250, date: "2026-10-29", categoryId: "provisions" };

  it("rejects two entries with the same id", () => {
    expect(validateSaveFile({ ...starter, transactions: [bread, { ...bread }] })).toBeNull();
  });

  it("rejects two pouches with the same id", () => {
    const twin = { ...starter.categories[0] };
    expect(validateSaveFile({ ...starter, categories: [...starter.categories, twin] })).toBeNull();
  });

  it("rejects amounts and limits above $1,000,000", () => {
    expect(validateSaveFile(saveWithEntry({ amountCents: 1e308 }))).toBeNull();
    const huge = starter.categories.map((c) =>
      c.id === "provisions" ? { ...c, monthlyLimitCents: 100_000_001 } : c,
    );
    expect(validateSaveFile({ ...starter, categories: huge })).toBeNull();
  });

  it("rejects impossible calendar dates", () => {
    expect(validateSaveFile(saveWithEntry({ date: "2026-02-30" }))).toBeNull();
    expect(validateSaveFile({ ...starter, logbookDays: ["2026-02-30"] })).toBeNull();
  });

  it("rejects a limit on an income pouch", () => {
    const withLimit = starter.categories.map((c) =>
      c.id === "wages" ? { ...c, monthlyLimitCents: 5000 } : c,
    );
    expect(validateSaveFile({ ...starter, categories: withLimit })).toBeNull();
  });

  it("merges repeated logbook days so rank isn't inflated", () => {
    const result = validateSaveFile({ ...starter, logbookDays: ["2026-10-01", "2026-10-01"] });
    expect(result?.logbookDays).toEqual(["2026-10-01"]);
  });
});

describe("savedByNewerApp", () => {
  it("spots a save from a newer version of the app", () => {
    expect(savedByNewerApp(JSON.stringify({ ...createStarterData(), version: 3 }))).toBe(true);
  });

  it("says no for this version, damaged text, or nothing", () => {
    expect(savedByNewerApp(JSON.stringify(createStarterData()))).toBe(false);
    expect(savedByNewerApp("garbage")).toBe(false);
    expect(savedByNewerApp(null)).toBe(false);
  });
});
