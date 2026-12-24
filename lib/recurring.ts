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
// (say, a next date decades ago) can't flood the ledger. With a bigger
// backlog than that, only the newest are added.
export const MAX_CATCH_UP = 120;

// How many due dates a catch-up will walk through before giving up on a
// rule: about 190 years of weekly dates. Only damaged data gets here.
const MAX_STEPS = 10_000;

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
// Stops counting at MAX_CATCH_UP + 1, which means "more than the limit".
export function alreadyDueCount(startDate: string, every: RepeatEvery, today: string): number {
  let count = 0;
  let date = nextOccurrence(startDate, every, startDate);
  while (date <= today && count <= MAX_CATCH_UP) {
    count++;
    date = nextOccurrence(startDate, every, date);
  }
  return count;
}

// What the entry form says about a count from alreadyDueCount.
// Says so plainly when older entries will be skipped (see applyRecurring).
export function catchUpHint(dueCount: number): string {
  if (dueCount <= 0) return "";
  if (dueCount === 1) return "1 more entry is already due and will be added too.";
  if (dueCount <= MAX_CATCH_UP) {
    return `${dueCount} more entries are already due and will be added too.`;
  }
  return `More than ${MAX_CATCH_UP} entries are already due. Only the newest ${MAX_CATCH_UP} will be added; the older ones will be skipped.`;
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
    // Every due date up to today, oldest first.
    const due: string[] = [];
    let nextDate = rule.nextDate;
    for (let steps = 0; nextDate <= today && steps < MAX_STEPS; steps++) {
      due.push(nextDate);
      nextDate = nextOccurrence(rule.startDate, rule.every, nextDate);
    }
    if (nextDate <= today) return rule; // absurdly far behind: leave it be

    // slice(-n) keeps the LAST n: with a huge backlog, the newest entries
    // are the ones worth having.
    for (const date of due.slice(-MAX_CATCH_UP)) {
      const entry = entryFor(rule, date);
      if (!existingIds.has(entry.id)) added.push(entry);
    }
    return nextDate === rule.nextDate ? rule : { ...rule, nextDate };
  });

  // Nothing moved (only possible for a rule left alone above): hand back
  // the same object, or the app would save and try again forever.
  if (recurring.every((rule, i) => rule === state.recurring[i])) return state;
  return { ...state, transactions: [...state.transactions, ...added], recurring };
}

// "Every month · next on Jan 3"
export function repeatSummary(rule: RecurringRule): string {
  return `${REPEAT_LABELS[rule.every]} · next on ${formatDay(rule.nextDate)}`;
}
