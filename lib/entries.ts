import { totals } from "./budget";
import { monthOf } from "./dates";
import { centsToInput, formatCents } from "./money";
import type { Category, EntryType, Transaction } from "./types";

// Newest date first. Entries on the same day show the most recently
// added first (new entries are added to the end of the list).
export function newestFirst(transactions: Transaction[]): Transaction[] {
  return transactions
    .map((transaction, index) => ({ transaction, index }))
    .sort((a, b) => {
      if (a.transaction.date !== b.transaction.date) {
        // "YYYY-MM-DD" text sorts in date order, so we can compare it directly.
        return a.transaction.date < b.transaction.date ? 1 : -1;
      }
      return b.index - a.index;
    })
    .map(({ transaction }) => transaction);
}

// What the Ledger page's search boxes are set to. Every part is
// optional: a part left out (or blank) doesn't narrow the list.
export interface EntryFilter {
  month?: string; // "2026-10"; leave out to search every month
  type?: EntryType;
  categoryId?: string;
  text?: string; // looked for in the note, the pouch's name and the amount
}

// The entries that match every part of the filter, in their saved order.
export function filterEntries(
  transactions: Transaction[],
  categories: Category[],
  filter: EntryFilter,
): Transaction[] {
  const pouchNames = new Map(categories.map((c) => [c.id, c.name]));
  // Lower-cased (here and below) so "Rent" finds "rent".
  const words = (filter.text ?? "").toLowerCase().split(/\s+/).filter(Boolean);

  return transactions.filter((entry) => {
    if (filter.month && monthOf(entry.date) !== filter.month) return false;
    if (filter.type && entry.type !== filter.type) return false;
    if (filter.categoryId && entry.categoryId !== filter.categoryId) return false;
    if (words.length === 0) return true;

    // Everything about the entry you might type, as one piece of text.
    const haystack = [
      entry.note ?? "",
      pouchNames.get(entry.categoryId) ?? "",
      formatCents(entry.amountCents), // "$1,200.00"
      centsToInput(entry.amountCents), // "1200.00"
    ]
      .join(" ")
      .toLowerCase();
    // Every word typed must appear somewhere.
    return words.every((word) => haystack.includes(word));
  });
}

// "3 entries · $40.00 in · $25.50 out", for the line above search results.
export function entriesSummary(transactions: Transaction[]): string {
  const count = transactions.length === 1 ? "1 entry" : `${transactions.length} entries`;
  const { incomeCents, expenseCents } = totals(transactions);
  const parts = [count];
  if (incomeCents > 0) parts.push(`${formatCents(incomeCents)} in`);
  if (expenseCents > 0) parts.push(`${formatCents(expenseCents)} out`);
  return parts.join(" · ");
}
