import { describe, expect, it } from "vitest";
import { entriesSummary, filterEntries, newestFirst } from "./entries";
import { createStarterData } from "./starterData";
import type { Transaction } from "./types";

function entry(id: string, date: string): Transaction {
  return { id, type: "expense", amountCents: 100, date, categoryId: "provisions" };
}

describe("newestFirst", () => {
  it("puts later dates first, and the most recently added first on the same day", () => {
    const early = entry("early", "2026-10-05");
    const late = entry("late", "2026-10-20");
    const earlyAddedLater = entry("early-2", "2026-10-05");

    expect(newestFirst([early, late, earlyAddedLater]).map((t) => t.id)).toEqual([
      "late",
      "early-2",
      "early",
    ]);
  });

  it("leaves the original list alone", () => {
    const list = [entry("a", "2026-10-01"), entry("b", "2026-10-02")];
    newestFirst(list);
    expect(list.map((t) => t.id)).toEqual(["a", "b"]);
  });
});

describe("filterEntries", () => {
  const { categories } = createStarterData();
  const entries: Transaction[] = [
    { id: "a", type: "expense", amountCents: 120000, date: "2026-10-01", categoryId: "lodging", note: "October rent" },
    { id: "b", type: "expense", amountCents: 1250, date: "2026-10-09", categoryId: "tavern", note: "Stew and ale" },
    { id: "c", type: "income", amountCents: 250000, date: "2026-10-15", categoryId: "wages" },
    { id: "d", type: "expense", amountCents: 120000, date: "2026-11-01", categoryId: "lodging", note: "November RENT" },
  ];
  const ids = (filter: Parameters<typeof filterEntries>[2]) =>
    filterEntries(entries, categories, filter).map((t) => t.id);

  it("returns everything for an empty filter", () => {
    expect(ids({})).toEqual(["a", "b", "c", "d"]);
    expect(ids({ text: "   " })).toEqual(["a", "b", "c", "d"]);
  });

  it("narrows by month, type and pouch", () => {
    expect(ids({ month: "2026-10" })).toEqual(["a", "b", "c"]);
    expect(ids({ type: "income" })).toEqual(["c"]);
    expect(ids({ categoryId: "lodging" })).toEqual(["a", "d"]);
    expect(ids({ month: "2026-11", categoryId: "lodging", type: "expense" })).toEqual(["d"]);
  });

  it("finds text in the note, whatever its capitals", () => {
    expect(ids({ text: "rent" })).toEqual(["a", "d"]);
    expect(ids({ text: "STEW" })).toEqual(["b"]);
  });

  it("finds text in the pouch's name, even with no note", () => {
    expect(ids({ text: "wages" })).toEqual(["c"]);
  });

  it("finds an amount typed with or without $ and commas", () => {
    expect(ids({ text: "1200" })).toEqual(["a", "d"]);
    expect(ids({ text: "$1,200.00" })).toEqual(["a", "d"]);
    expect(ids({ text: "12.50" })).toEqual(["b"]);
  });

  it("needs every word to match", () => {
    expect(ids({ text: "november rent" })).toEqual(["d"]);
    expect(ids({ text: "rent tavern" })).toEqual([]);
  });
});

describe("entriesSummary", () => {
  const make = (type: "income" | "expense", amountCents: number): Transaction => ({
    id: `${type}${amountCents}`,
    type,
    amountCents,
    date: "2026-10-01",
    categoryId: type === "income" ? "wages" : "tavern",
  });

  it("counts the entries and adds up gold in and out", () => {
    expect(entriesSummary([make("income", 4000), make("expense", 2550), make("expense", 1000)])).toBe(
      "3 entries · $40.00 in · $35.50 out",
    );
  });

  it("leaves out a side with nothing in it", () => {
    expect(entriesSummary([make("expense", 500)])).toBe("1 entry · $5.00 out");
    expect(entriesSummary([])).toBe("0 entries");
  });
});
