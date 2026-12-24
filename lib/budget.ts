// The budget math behind the Guild Hall. Every number here is worked
// out from the saved entries; none of it is ever stored.

import { formatMonth, monthOf } from "./dates";
import { formatCents } from "./money";
import type { Category, Transaction } from "./types";

// The entries dated in one month, e.g. "2026-10".
export function monthTransactions(transactions: Transaction[], month: string): Transaction[] {
  return transactions.filter((t) => monthOf(t.date) === month);
}

function sumCents(transactions: Transaction[]): number {
  return transactions.reduce((total, t) => total + t.amountCents, 0);
}

export interface Totals {
  incomeCents: number;
  expenseCents: number;
  remainingCents: number;
}

// Gold in, gold out and what's left, for any list of entries.
export function totals(transactions: Transaction[]): Totals {
  const incomeCents = sumCents(transactions.filter((t) => t.type === "income"));
  const expenseCents = sumCents(transactions.filter((t) => t.type === "expense"));
  // Can be negative: that means more went out than came in.
  return { incomeCents, expenseCents, remainingCents: incomeCents - expenseCents };
}

export function monthTotals(transactions: Transaction[], month: string): Totals {
  return totals(monthTransactions(transactions, month));
}

// A pouch's limit in one month: that month's own limit if it has one,
// otherwise the usual limit. undefined means no limit.
export function limitFor(category: Category, month: string): number | undefined {
  return category.monthLimits?.[month] ?? category.monthlyLimitCents;
}

// A pouch's month-by-month limits with one month set, or cleared when
// `cents` is undefined. Returns undefined when none are left, so a pouch
// without any doesn't carry an empty list around.
export function withMonthLimit(
  monthLimits: Record<string, number> | undefined,
  month: string,
  cents: number | undefined,
): Record<string, number> | undefined {
  const next = { ...monthLimits };
  if (cents === undefined) delete next[month];
  else next[month] = cents;
  return Object.keys(next).length > 0 ? next : undefined;
}

// The words beside a pouch on the Coin Pouches page, for one month.
export function limitText(category: Category, month: string): string {
  const usual = category.monthlyLimitCents;
  const thisMonth = category.monthLimits?.[month];
  if (thisMonth !== undefined) {
    const rest = usual === undefined ? "no limit other months" : `usually ${formatCents(usual)}`;
    return `Limit ${formatCents(thisMonth)} in ${formatMonth(month)} (${rest})`;
  }
  return usual === undefined ? "No limit" : `Limit ${formatCents(usual)} / month`;
}

export type BudgetStatus = "under" | "near" | "at" | "over";

export function budgetStatus(spentCents: number, limitCents: number): BudgetStatus {
  if (spentCents > limitCents) return "over";
  if (spentCents === limitCents) return "at";
  // "spent is at least 80% of limit", written with whole numbers only
  // (spent / limit >= 0.8 is the same as spent * 5 >= limit * 4).
  if (spentCents * 5 >= limitCents * 4) return "near";
  return "under";
}

export interface PouchUsage {
  category: Category;
  spentCents: number;
  limitCents: number;
  leftCents: number; // negative when over the limit
  percent: number; // 0.45 = 45% used; can go above 1
  status: BudgetStatus;
}

function spentInPouch(transactions: Transaction[], categoryId: string, month: string): number {
  return sumCents(
    monthTransactions(transactions, month).filter(
      (t) => t.type === "expense" && t.categoryId === categoryId,
    ),
  );
}

// Every expense pouch that has a limit in this month, in the user's pouch order.
export function pouchUsage(
  categories: Category[],
  transactions: Transaction[],
  month: string,
): PouchUsage[] {
  return categories
    .filter((c) => c.type === "expense" && limitFor(c, month) !== undefined)
    .map((category) => {
      const limitCents = limitFor(category, month) as number;
      const spentCents = spentInPouch(transactions, category.id, month);
      return {
        category,
        spentCents,
        limitCents,
        leftCents: limitCents - spentCents,
        percent: spentCents / limitCents,
        status: budgetStatus(spentCents, limitCents),
      };
    });
}

// Expense pouches without a limit: just how much went into each.
export function unlimitedSpending(
  categories: Category[],
  transactions: Transaction[],
  month: string,
): { category: Category; spentCents: number }[] {
  return categories
    .filter((c) => c.type === "expense" && limitFor(c, month) === undefined)
    .map((category) => ({
      category,
      spentCents: spentInPouch(transactions, category.id, month),
    }));
}

// ---------- Budget bar helpers ----------

export const BAR_SEGMENTS = 10;

// How many of the bar's 10 segments to fill. Capped at 10 when over.
export function filledSegments(spentCents: number, limitCents: number): number {
  return Math.min(BAR_SEGMENTS, Math.round((spentCents * BAR_SEGMENTS) / limitCents));
}

// The words under a budget bar, so the meaning never depends on color.
export function budgetBarText(usage: PouchUsage): string {
  if (usage.status === "over") return `Over by ${formatCents(-usage.leftCents)}`;
  return `${formatCents(usage.spentCents)} of ${formatCents(usage.limitCents)} used · ${formatCents(usage.leftCents)} left`;
}

// The words next to a pouch in the Coin Pouch picker, for one month.
// Calm wording: never shame spending. Income pouches have no limit to show.
export function pouchLeftText(
  category: Category,
  transactions: Transaction[],
  month: string,
): { text: string; tone: "good" | "at" | "over" | "none" } | null {
  if (category.type === "income") return null;
  const limitCents = limitFor(category, month);
  if (limitCents === undefined) return { text: "no limit", tone: "none" };

  const leftCents = limitCents - spentInPouch(transactions, category.id, month);
  if (leftCents < 0) return { text: `${formatCents(-leftCents)} over`, tone: "over" };
  return { text: `${formatCents(leftCents)} left`, tone: leftCents === 0 ? "at" : "good" };
}

// A heads-up for the entry form: where this entry would leave its pouch's
// limit for the month. null when there's nothing worth saying (income, no
// limit, or still comfortably under). Calm wording: it states the numbers
// and never tells you not to spend.
// `ignoreId` is the entry being edited, so it isn't counted twice.
export function limitHint(
  category: Category,
  transactions: Transaction[],
  month: string,
  entryCents: number,
  ignoreId?: string,
): string | null {
  const others = transactions.filter((t) => t.id !== ignoreId);
  // Empty for an income pouch or one with no limit that month.
  const [usage] = pouchUsage([category], others, month);
  if (!usage) return null;

  const { limitCents } = usage;
  const afterCents = usage.spentCents + entryCents;
  const limit = `${formatCents(limitCents)} limit for ${formatMonth(month)}`;

  switch (budgetStatus(afterCents, limitCents)) {
    case "over":
      return `With this entry, ${category.name} will be ${formatCents(afterCents - limitCents)} past its ${limit}.`;
    case "at":
      return `With this entry, ${category.name} will be exactly at its ${limit}.`;
    case "near":
      return `With this entry, ${category.name} will have ${formatCents(limitCents - afterCents)} left of its ${limit}.`;
    default:
      return null;
  }
}
