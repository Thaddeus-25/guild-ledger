// Repeating entries: rent, subscriptions, paychecks.
//
// A RecurringRule says "add this entry every month" and remembers the
// next date one is due. Nothing runs while the app is closed, so each
// time the ledger opens, applyRecurring() catches up: it adds an entry
// for every due date up to today and moves the rule's next date forward.

import { addDays } from "./calendar";
import { daysInMonth, formatDay, monthOf, shiftMonth } from "./dates";
import { newId } from "./ids";
import type { RecurringRule, RepeatEvery, SaveFile, Transaction } from "./types";

// The most entries one rule ever adds in one catch-up, so damaged data
// (say, a next date centuries ago) can't flood the ledger. Past that, the
// rule skips ahead to its next date after today and carries on from there.
export const MAX_CATCH_UP = 120;

export const REPEAT_LABELS: Record<RepeatEvery, string> = {
  week: "Every week",
  "2weeks": "Every 2 weeks",
  month: "Every month",
  year: "Every year",
};

// The date after `current` in a rule's rhythm. Monthly and yearly rules
// aim for the start date's day of the month, and settle for the month's
// last day when it's too short: the 31st becomes Feb 28, then Mar 31 again.
export function nextOccurrence(startDate: string, every: RepeatEvery, current: string): string {
  if (every === "week") return addDays(current, 7);
  if (every === "2weeks") return addDays(current, 14);

  const month = shiftMonth(monthOf(current), every === "month" ? 1 : 12);
  const day = Math.min(Number(startDate.slice(8)), daysInMonth(month));
  return `${month}-${String(day).padStart(2, "0")}`;
}

// The entry a rule adds on one date. The id is built from the rule and
// the date, so the same due date can never be added twice. It's joined
// with "_" because the id goes into the edit page's address, and a
// character like "@" would arrive there changed into "%40".
function entryFor(rule: RecurringRule, date: string): Transaction {
  return {
    id: `${rule.id}_${date}`,
    type: rule.type,
    amountCents: rule.amountCents,
    date,
    categoryId: rule.categoryId,
    note: rule.note,
    recurringId: rule.id,
  };
}

// Turns a new entry into a repeating one: the entry itself (recorded
// now) and the rule that adds the later ones, linked by the rule's id.
export function startRepeating(
  entry: Omit<Transaction, "id">,
  every: RepeatEvery,
  makeId: () => string = newId,
): { transaction: Transaction; rule: RecurringRule } {
  const ruleId = makeId();
  const { date, ...details } = entry; // the rule keeps everything but the date
  return {
    transaction: { id: makeId(), ...entry, recurringId: ruleId },
    rule: {
      id: ruleId,
      ...details,
      every,
      startDate: date,
      nextDate: nextOccurrence(date, every, date),
    },
  };
}

// How many entries a repeating entry starting on `startDate` adds straight
// away, besides the first: one for each due date that has already passed.
export function alreadyDueCount(startDate: string, every: RepeatEvery, today: string): number {
  let count = 0;
  let date = nextOccurrence(startDate, every, startDate);
  while (date <= today && count < MAX_CATCH_UP) {
    count++;
    date = nextOccurrence(startDate, every, date);
  }
  return count;
}

export function hasDueEntries(rules: RecurringRule[], today: string): boolean {
  // "YYYY-MM-DD" text sorts in date order, so <= compares dates.
  return rules.some((rule) => rule.nextDate <= today);
}

// Adds every entry that has come due and moves each rule forward.
// Returns the same object when nothing was due, so callers can tell.
export function applyRecurring(state: SaveFile, today: string): SaveFile {
  if (!hasDueEntries(state.recurring, today)) return state;

  const existingIds = new Set(state.transactions.map((t) => t.id));
  const added: Transaction[] = [];

  const recurring = state.recurring.map((rule) => {
    let nextDate = rule.nextDate;
    for (let count = 0; nextDate <= today && count < MAX_CATCH_UP; count++) {
      const entry = entryFor(rule, nextDate);
      if (!existingIds.has(entry.id)) added.push(entry);
      nextDate = nextOccurrence(rule.startDate, rule.every, nextDate);
    }
    // Hit the limit: skip the rest of the backlog without adding entries.
    while (nextDate <= today) nextDate = nextOccurrence(rule.startDate, rule.every, nextDate);
    return nextDate === rule.nextDate ? rule : { ...rule, nextDate };
  });

  return { ...state, transactions: [...state.transactions, ...added], recurring };
}

// "Every month · next on Jan 3"
export function repeatSummary(rule: RecurringRule): string {
  return `${REPEAT_LABELS[rule.every]} · next on ${formatDay(rule.nextDate)}`;
}
