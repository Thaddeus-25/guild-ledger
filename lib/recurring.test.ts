import { describe, expect, it } from "vitest";
import {
  alreadyDueCount,
  applyRecurring,
  catchUpHint,
  hasDueEntries,
  MAX_CATCH_UP,
  nextOccurrence,
  repeatSummary,
  startRepeating,
} from "./recurring";
import { createStarterData } from "./starterData";
import type { RecurringRule, SaveFile } from "./types";

const rent: RecurringRule = {
  id: "r1",
  type: "expense",
  amountCents: 80000,
  categoryId: "lodging",
  note: "Rent",
  every: "month",
  startDate: "2026-10-01",
  nextDate: "2026-11-01",
};

function ledgerWith(...recurring: RecurringRule[]): SaveFile {
  return { ...createStarterData(), recurring };
}

describe("nextOccurrence", () => {
  it("moves a week or two weeks ahead", () => {
    expect(nextOccurrence("2026-10-28", "week", "2026-10-28")).toBe("2026-11-04");
    expect(nextOccurrence("2026-12-25", "2weeks", "2026-12-25")).toBe("2027-01-08");
  });

  it("keeps the day of the month, rolling into the next year", () => {
    expect(nextOccurrence("2026-10-15", "month", "2026-12-15")).toBe("2027-01-15");
  });

  it("uses a short month's last day, then goes back to the usual day", () => {
    expect(nextOccurrence("2026-01-31", "month", "2026-01-31")).toBe("2026-02-28");
    expect(nextOccurrence("2026-01-31", "month", "2026-02-28")).toBe("2026-03-31");
  });

  it("repeats yearly, with Feb 29 falling back to Feb 28", () => {
    expect(nextOccurrence("2026-05-09", "year", "2026-05-09")).toBe("2027-05-09");
    expect(nextOccurrence("2028-02-29", "year", "2028-02-29")).toBe("2029-02-28");
    expect(nextOccurrence("2028-02-29", "year", "2031-02-28")).toBe("2032-02-29");
  });
});

describe("applyRecurring", () => {
  it("returns the same ledger when nothing is due", () => {
    const state = ledgerWith(rent);
    expect(hasDueEntries(state.recurring, "2026-10-31")).toBe(false);
    expect(applyRecurring(state, "2026-10-31")).toBe(state);
  });

  it("adds an entry on the due date and moves the rule on", () => {
    const state = applyRecurring(ledgerWith(rent), "2026-11-01");
    expect(state.transactions).toEqual([
      {
        id: "r1_2026-11-01",
        type: "expense",
        amountCents: 80000,
        date: "2026-11-01",
        categoryId: "lodging",
        note: "Rent",
        recurringId: "r1",
      },
    ]);
    expect(state.recurring[0].nextDate).toBe("2026-12-01");
  });

  it("catches up on every date missed while the app was closed", () => {
    const state = applyRecurring(ledgerWith(rent), "2027-01-20");
    expect(state.transactions.map((t) => t.date)).toEqual(["2026-11-01", "2026-12-01", "2027-01-01"]);
    expect(state.recurring[0].nextDate).toBe("2027-02-01");
  });

  it("doesn't stamp the logbook", () => {
    expect(applyRecurring(ledgerWith(rent), "2026-11-01").logbookDays).toEqual([]);
  });

  it("never adds the same due date twice", () => {
    const once = applyRecurring(ledgerWith(rent), "2026-11-01");
    // The rule was wound back (say, by an older copy of the ledger).
    const rewound = { ...once, recurring: [rent] };
    expect(applyRecurring(rewound, "2026-11-01").transactions).toHaveLength(1);
  });

  it("leaves rules that aren't due alone", () => {
    const wages: RecurringRule = { ...rent, id: "r2", type: "income", categoryId: "wages", nextDate: "2026-11-15" };
    const state = applyRecurring(ledgerWith(rent, wages), "2026-11-01");
    expect(state.recurring[1]).toBe(wages);
  });

  it("adds only the newest entries when the backlog is huge", () => {
    const old: RecurringRule = { ...rent, every: "week", startDate: "2000-01-01", nextDate: "2000-01-01" };
    const state = applyRecurring(ledgerWith(old), "2026-11-01");
    expect(state.transactions).toHaveLength(MAX_CATCH_UP);
    // The newest due date is there, and the oldest ones were skipped.
    expect(state.transactions.at(-1)?.date).toBe("2026-10-31");
    expect(state.transactions[0].date > "2024-01-01").toBe(true);
    // Caught up: the next date is in the future, so nothing more is added.
    expect(state.recurring[0].nextDate).toBe("2026-11-07");
    expect(applyRecurring(state, "2026-11-01")).toBe(state);
  });

  it("still adds the newest entries when the next date is centuries ago", () => {
    const ancient: RecurringRule = { ...rent, every: "week", startDate: "1000-01-01", nextDate: "1000-01-01" };
    const after = applyRecurring(ledgerWith(ancient), "2026-11-01");
    expect(after.transactions).toHaveLength(MAX_CATCH_UP);
    expect(after.transactions.map((t) => t.date).at(-1)).toBe("2026-10-28");
    expect(after.recurring[0].nextDate > "2026-11-01").toBe(true);
  });
});

describe("startRepeating", () => {
  it("links the first entry to a rule that starts at the next date", () => {
    const ids = ["rule-id", "entry-id"];
    const entry = { type: "expense" as const, amountCents: 80000, date: "2026-10-31", categoryId: "lodging", note: "Rent" };
    const { transaction, rule } = startRepeating(entry, "month", () => ids.shift() as string);
    expect(transaction).toEqual({ id: "entry-id", ...entry, recurringId: "rule-id" });
    expect(rule).toEqual({
      id: "rule-id",
      type: "expense",
      amountCents: 80000,
      categoryId: "lodging",
      note: "Rent",
      every: "month",
      startDate: "2026-10-31",
      nextDate: "2026-11-30",
    });
  });
});

describe("alreadyDueCount", () => {
  it("counts the due dates that have passed since the first entry", () => {
    expect(alreadyDueCount("2026-10-01", "month", "2026-10-20")).toBe(0);
    expect(alreadyDueCount("2026-10-01", "month", "2026-11-01")).toBe(1);
    expect(alreadyDueCount("2026-10-01", "week", "2026-10-29")).toBe(4);
  });

  it("stops one past the limit, meaning 'more than the limit'", () => {
    expect(alreadyDueCount("2020-01-01", "week", "2026-10-29")).toBe(MAX_CATCH_UP + 1);
  });
});

describe("catchUpHint", () => {
  it("says how many entries will be added", () => {
    expect(catchUpHint(0)).toBe("");
    expect(catchUpHint(1)).toBe("1 more entry is already due and will be added too.");
    expect(catchUpHint(5)).toBe("5 more entries are already due and will be added too.");
  });

  it("says older entries are skipped when over the limit", () => {
    expect(catchUpHint(MAX_CATCH_UP + 1)).toContain("Only the newest 120 will be added");
  });
});

describe("repeatSummary", () => {
  it("says how often and when it's next due", () => {
    expect(repeatSummary(rent)).toBe("Every month · next on Nov 1");
  });
});
