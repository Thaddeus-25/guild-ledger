// Turns the ledger's entries into CSV text ("comma-separated values"):
// one line per entry with commas between the columns. Spreadsheet apps
// such as Excel and Google Sheets open it as a table.

import { centsToInput } from "./money";
import type { Category, Transaction } from "./types";

const HEADER = ["Date", "Type", "Pouch", "Amount", "Note"];

// An invisible mark at the very start of the file that tells Excel the
// text is UTF-8, so accented letters in notes come out right.
const UTF8_MARK = "\uFEFF";

// Makes one value safe to put between commas.
export function csvCell(value: string): string {
  let text = value;
  // A spreadsheet runs a cell that starts with = + - or @ (or a tab or
  // line-break character before one) as a formula.
  // A note like "=1+1" must stay plain text, so it gets a leading '
  // (the spreadsheet's own "this is text" mark).
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  // A comma, quote or line break would be read as the end of the cell,
  // so such a value is wrapped in quotes, with its own quotes doubled.
  if (/[",\r\n]/.test(text)) text = `"${text.replaceAll('"', '""')}"`;
  return text;
}

// The whole ledger as CSV, oldest entry first.
export function entriesToCsv(transactions: Transaction[], categories: Category[]): string {
  const pouchNames = new Map(categories.map((c) => [c.id, c.name]));
  // "YYYY-MM-DD" text sorts in date order. sort() is stable, so entries
  // on the same day keep the order they were recorded in.
  const oldestFirst = [...transactions].sort((a, b) => a.date.localeCompare(b.date));

  const rows = oldestFirst.map((entry) => [
    entry.date,
    entry.type === "income" ? "Income" : "Expense",
    pouchNames.get(entry.categoryId) ?? "Unknown pouch",
    centsToInput(entry.amountCents), // "1200.00": no $ or commas, so it's read as a number
    entry.note ?? "",
  ]);

  // "\r\n" line endings are what the CSV standard and Excel expect.
  const lines = [HEADER, ...rows].map((row) => row.map(csvCell).join(","));
  return UTF8_MARK + lines.join("\r\n") + "\r\n";
}
