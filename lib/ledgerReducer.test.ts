import { describe, expect, it } from "vitest";
import { ledgerReducer } from "./ledgerReducer";
import { createStarterData } from "./starterData";
import type { RecurringRule, SaveFile, Transaction } from "./types";

const entry: Transaction = {
  id: "t1",
  type: "expense",
  amountCents: 500,
  date: "2026-10-20",
  categoryId: "provisions",
};

// Makes an object (and everything inside it) read-only, so any
// attempt to change it in place throws an error.
function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object") {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

function withEntry(): SaveFile {
  return ledgerReducer(createStarterData(), {
    type: "addTransaction",
    transaction: entry,
    today: "2026-10-29",
  });
}

describe("ledgerReducer", () => {
  it("adds an entry and stamps today's logbook day", () => {
    const state = withEntry();
    expect(state.transactions).toEqual([entry]);
    expect(state.logbookDays).toEqual(["2026-10-29"]);
  });

  it("stamps each day only once", () => {
    const state = ledgerReducer(withEntry(), {
      type: "addTransaction",
      transaction: { ...entry, id: "t2" },
      today: "2026-10-29",
    });
    expect(state.transactions).toHaveLength(2);
    expect(state.logbookDays).toEqual(["2026-10-29"]);
  });

  it("adds several entries at once (a split payment) with one logbook stamp", () => {
    const state = ledgerReducer(withEntry(), {
      type: "addTransactions",
      transactions: [
        { ...entry, id: "t2" },
        { ...entry, id: "t3", categoryId: "tavern" },
      ],
      today: "2026-10-30",
    });
    expect(state.transactions.map((t) => t.id)).toEqual(["t1", "t2", "t3"]);
    expect(state.logbookDays).toEqual(["2026-10-29", "2026-10-30"]);
  });

  it("keeps logbook stamps when an entry is deleted", () => {
    const state = ledgerReducer(withEntry(), { type: "deleteTransaction", id: "t1" });
    expect(state.transactions).toEqual([]);
    expect(state.logbookDays).toEqual(["2026-10-29"]);
  });

  it("updates an entry by id", () => {
    const state = ledgerReducer(withEntry(), {
      type: "updateTransaction",
      transaction: { ...entry, amountCents: 900 },
    });
    expect(state.transactions[0].amountCents).toBe(900);
  });

  it("refuses to delete a pouch that still has entries", () => {
    const state = withEntry();
    expect(ledgerReducer(state, { type: "deleteCategory", id: "provisions" })).toBe(state);
  });

  it("deletes an empty pouch", () => {
    const state = ledgerReducer(createStarterData(), { type: "deleteCategory", id: "tavern" });
    expect(state.categories.some((c) => c.id === "tavern")).toBe(false);
  });

  it("adds and updates pouches", () => {
    const added = ledgerReducer(createStarterData(), {
      type: "addCategory",
      category: { id: "pets", name: "Pets", type: "expense", icon: "heart" },
    });
    const updated = ledgerReducer(added, {
      type: "updateCategory",
      category: { id: "pets", name: "Pets", type: "expense", icon: "heart", monthlyLimitCents: 5000 },
    });
    expect(updated.categories.find((c) => c.id === "pets")?.monthlyLimitCents).toBe(5000);
  });

  it("turns rewards on and off", () => {
    const state = ledgerReducer(createStarterData(), { type: "setShowRewards", value: false });
    expect(state.settings.showRewards).toBe(false);
  });

  it("never changes the old state in place", () => {
    const frozen = deepFreeze(withEntry());
    expect(() => {
      ledgerReducer(frozen, { type: "addTransaction", transaction: { ...entry, id: "t2" }, today: "2026-10-30" });
      ledgerReducer(frozen, { type: "updateTransaction", transaction: { ...entry, amountCents: 1 } });
      ledgerReducer(frozen, { type: "deleteTransaction", id: "t1" });
      ledgerReducer(frozen, { type: "addCategory", category: { id: "x", name: "X", type: "expense", icon: "gem" } });
      ledgerReducer(frozen, { type: "updateCategory", category: { ...frozen.categories[0], name: "Pay" } });
      ledgerReducer(frozen, { type: "deleteCategory", id: "tavern" });
      ledgerReducer(frozen, { type: "setShowRewards", value: false });
      ledgerReducer(frozen, { type: "replaceAll", data: createStarterData() });
    }).not.toThrow();
  });
  describe("repeating entries", () => {
    const rule: RecurringRule = {
      id: "r1",
      type: "expense",
      amountCents: 500,
      categoryId: "provisions",
      every: "month",
      startDate: "2026-10-20",
      nextDate: "2026-11-20",
    };

    function withRule(): SaveFile {
      return ledgerReducer(createStarterData(), {
        type: "addRepeating",
        transaction: { ...entry, recurringId: "r1" },
        rule,
        today: "2026-10-29",
      });
    }

    it("records the first entry, the rule and a logbook stamp together", () => {
      const state = withRule();
      expect(state.transactions).toEqual([{ ...entry, recurringId: "r1" }]);
      expect(state.recurring).toEqual([rule]);
      expect(state.logbookDays).toEqual(["2026-10-29"]);
    });

    it("adds later entries at once when the first is dated in the past", () => {
      const state = ledgerReducer(createStarterData(), {
        type: "addRepeating",
        transaction: { ...entry, recurringId: "r1" },
        rule,
        today: "2026-12-01",
      });
      expect(state.transactions.map((t) => t.date)).toEqual(["2026-10-20", "2026-11-20"]);
      expect(state.recurring[0].nextDate).toBe("2026-12-20");
    });

    it("changes a rule without touching entries already added", () => {
      const state = ledgerReducer(withRule(), { type: "updateRecurring", rule: { ...rule, amountCents: 900 } });
      expect(state.recurring[0].amountCents).toBe(900);
      expect(state.transactions[0].amountCents).toBe(500);
    });

    it("stops a rule but keeps its entries", () => {
      const state = ledgerReducer(withRule(), { type: "deleteRecurring", id: "r1" });
      expect(state.recurring).toEqual([]);
      expect(state.transactions).toHaveLength(1);
    });

    it("adds the entries that have come due", () => {
      const state = ledgerReducer(withRule(), { type: "runRecurring", today: "2026-12-25" });
      expect(state.transactions.map((t) => t.date)).toEqual(["2026-10-20", "2026-11-20", "2026-12-20"]);
    });

    it("returns the same state when nothing is due", () => {
      const before = withRule();
      expect(ledgerReducer(before, { type: "runRecurring", today: "2026-10-29" })).toBe(before);
    });

    it("refuses to delete a pouch a repeating entry still uses", () => {
      const noEntries = { ...withRule(), transactions: [] };
      expect(ledgerReducer(noEntries, { type: "deleteCategory", id: "provisions" })).toBe(noEntries);
    });
  });
});
