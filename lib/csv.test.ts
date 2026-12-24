import { describe, expect, it } from "vitest";
import { csvCell, entriesToCsv } from "./csv";
import { createStarterData } from "./starterData";
import type { Transaction } from "./types";

describe("csvCell", () => {
  it("leaves plain text alone", () => {
    expect(csvCell("October rent")).toBe("October rent");
    expect(csvCell("")).toBe("");
  });

  it("wraps commas, quotes and line breaks in quotes", () => {
    expect(csvCell("bread, cheese")).toBe('"bread, cheese"');
    expect(csvCell('the "good" ale')).toBe('"the ""good"" ale"');
    expect(csvCell("two\nlines")).toBe('"two\nlines"');
  });

  it("stops a spreadsheet from running a value as a formula", () => {
    expect(csvCell("=SUM(A1:A9)")).toBe("'=SUM(A1:A9)");
    expect(csvCell("+1")).toBe("'+1");
    expect(csvCell("-5 refund")).toBe("'-5 refund");
    expect(csvCell("@home")).toBe("'@home");
    expect(csvCell('=HYPERLINK("x","y")')).toBe(`"'=HYPERLINK(""x"",""y"")"`);
  });
});

describe("entriesToCsv", () => {
  const { categories } = createStarterData();

  it("gives just the header for an empty ledger", () => {
    expect(entriesToCsv([], categories)).toBe("\uFEFFDate,Type,Pouch,Amount,Note\r\n");
  });

  it("writes one line per entry, oldest first", () => {
    const entries: Transaction[] = [
      { id: "b", type: "expense", amountCents: 120000, date: "2026-10-03", categoryId: "lodging", note: "Rent, October" },
      { id: "a", type: "income", amountCents: 250050, date: "2026-10-01", categoryId: "wages" },
      { id: "c", type: "expense", amountCents: 5, date: "2026-10-03", categoryId: "gone" },
    ];
    expect(entriesToCsv(entries, categories)).toBe(
      [
        "\uFEFFDate,Type,Pouch,Amount,Note",
        "2026-10-01,Income,Wages,2500.50,",
        '2026-10-03,Expense,Lodging,1200.00,"Rent, October"',
        "2026-10-03,Expense,Unknown pouch,0.05,",
        "",
      ].join("\r\n"),
    );
  });
});
