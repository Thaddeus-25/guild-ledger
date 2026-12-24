// The numbers behind the Guild report page: the month in a few
// sentences, and charts of where the gold went. Like the budget maths, all of it is worked out from the saved
// entries; nothing here is stored.

import { monthTotals, monthTransactions, pouchUsage, totals } from "./budget";
import { formatDay, formatMonth, shiftMonth } from "./dates";
import { formatCents } from "./money";
import type { Category, Transaction } from "./types";

export interface PouchSpending {
  category: Category;
  spentCents: number;
  percent: number; // share of the month's spending, 0–100, rounded
}

// Each expense pouch that was spent from in a month, biggest first.
export function spendingByPouch(
  categories: Category[],
  transactions: Transaction[],
  month: string,
): PouchSpending[] {
  // Add up each pouch's expenses in one pass over the month's entries.
  const spent = new Map<string, number>();
  let totalCents = 0;
  for (const entry of monthTransactions(transactions, month)) {
    if (entry.type !== "expense") continue;
    spent.set(entry.categoryId, (spent.get(entry.categoryId) ?? 0) + entry.amountCents);
    totalCents += entry.amountCents;
  }

  return categories
    .filter((category) => spent.has(category.id))
    .map((category) => {
      const spentCents = spent.get(category.id) as number;
      return { category, spentCents, percent: Math.round((spentCents * 100) / totalCents) };
    })
    .sort((a, b) => b.spentCents - a.spentCents); // sort() is stable: ties keep pouch order
}

export interface MonthPoint {
  month: string; // "2026-10"
  incomeCents: number;
  expenseCents: number;
}

// Income and spending for the `count` months ending with `endMonth`,
// oldest first.
export function monthTrend(transactions: Transaction[], endMonth: string, count = 6): MonthPoint[] {
  return Array.from({ length: count }, (_, i) => {
    const month = shiftMonth(endMonth, i - (count - 1));
    const { incomeCents, expenseCents } = monthTotals(transactions, month);
    return { month, incomeCents, expenseCents };
  });
}

// The biggest amount in a trend, so every month's bars share one scale.
// 0 means there's nothing to draw.
export function trendMaxCents(points: MonthPoint[]): number {
  return Math.max(0, ...points.map((p) => Math.max(p.incomeCents, p.expenseCents)));
}

// How wide to draw a chart bar, as a percent of the full width. A real
// amount is never thinner than 1%, so it stays visible beside a big one.
export function barWidthPercent(value: number, max: number): number {
  if (value <= 0 || max <= 0) return 0;
  return Math.min(100, Math.max(1, (value * 100) / max));
}

// The month in a few plain sentences, for the top of the Guild report.
// Empty when the month has no entries. The wording only states what
// happened; it never calls spending good or bad.
export function monthSummary(
  categories: Category[],
  transactions: Transaction[],
  month: string,
): string[] {
  const entries = monthTransactions(transactions, month);
  if (entries.length === 0) return [];

  const { incomeCents, expenseCents, remainingCents } = totals(entries);
  const lines = [
    entries.length === 1 ? "1 entry was recorded." : `${entries.length} entries were recorded.`,
    `${formatCents(incomeCents)} came in and ${formatCents(expenseCents)} went out, ` +
      (remainingCents >= 0
        ? `leaving ${formatCents(remainingCents)}.`
        : `${formatCents(-remainingCents)} more than came in.`),
  ];

  const [top] = spendingByPouch(categories, entries, month);
  if (top) {
    lines.push(
      `The most gold went to ${top.category.name}: ${formatCents(top.spentCents)} (${top.percent}% of spending).`,
    );
  }

  // The biggest single expense; the first one recorded wins a tie.
  let biggest: Transaction | undefined;
  for (const entry of entries) {
    if (entry.type === "expense" && (!biggest || entry.amountCents > biggest.amountCents)) {
      biggest = entry;
    }
  }
  if (biggest) {
    const pouch = categories.find((c) => c.id === biggest.categoryId);
    const where = pouch ? ` in ${pouch.name}` : "";
    const note = biggest.note ? ` (${biggest.note})` : "";
    lines.push(
      `The largest single expense was ${formatCents(biggest.amountCents)}${where} on ${formatDay(biggest.date)}${note}.`,
    );
  }

  // Compared with the month before, when that month has entries at all.
  const lastMonth = shiftMonth(month, -1);
  const before = monthTransactions(transactions, lastMonth);
  if (before.length > 0) {
    const change = expenseCents - totals(before).expenseCents;
    const versus =
      change === 0
        ? "the same as"
        : `${formatCents(Math.abs(change))} ${change > 0 ? "more" : "less"} than`;
    lines.push(`Spending was ${versus} in ${formatMonth(lastMonth)}.`);
  }

  const limits = pouchUsage(categories, entries, month);
  if (limits.length > 0) {
    const over = limits.filter((usage) => usage.status === "over");
    const within = limits.length - over.length;
    let line = `${within} of ${limits.length} pouch ${limits.length === 1 ? "limit" : "limits"} held.`;
    if (over.length > 0) {
      const names = over.map((u) => `${u.category.name} (by ${formatCents(-u.leftCents)})`);
      line += ` Past the limit: ${names.join(", ")}.`;
    }
    lines.push(line);
  }

  return lines;
}
