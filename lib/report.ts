// The numbers behind the Guild report page: charts of where the gold
// went. Like the budget maths, all of it is worked out from the saved
// entries; nothing here is stored.

import { monthTotals, monthTransactions } from "./budget";
import { shiftMonth } from "./dates";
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
