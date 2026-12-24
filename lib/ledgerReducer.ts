// Every change to the ledger goes through this one function.
// It takes the current data and an "action" describing the change,
// and returns NEW data. It never edits the old data in place.

import { applyRecurring } from "./recurring";
import { questMoveBlock } from "./quests";
import type { Category, Quest, RecurringRule, SaveFile, Transaction } from "./types";

export type LedgerAction =
  | { type: "addTransaction"; transaction: Transaction; today: string }
  | { type: "addTransactions"; transactions: Transaction[]; today: string } // a split payment
  | { type: "updateTransaction"; transaction: Transaction }
  | { type: "deleteTransaction"; id: string }
  // A new entry that repeats: its first entry, plus the rule for the rest.
  | { type: "addRepeating"; transaction: Transaction; rule: RecurringRule; today: string }
  | { type: "updateRecurring"; rule: RecurringRule }
  | { type: "deleteRecurring"; id: string } // stops it; entries already added stay
  | { type: "runRecurring"; today: string } // add the entries that have come due
  | { type: "addCategory"; category: Category }
  | { type: "updateCategory"; category: Category }
  | { type: "deleteCategory"; id: string }
  | { type: "addQuest"; quest: Quest }
  | { type: "updateQuest"; quest: Quest }
  | { type: "deleteQuest"; id: string }
  // Put gold into a quest (a positive number) or take it out (negative).
  | { type: "moveQuestGold"; id: string; cents: number }
  | { type: "setShowRewards"; value: boolean }
  | { type: "replaceAll"; data: SaveFile };

// How many entries belong to a pouch.
export function entriesInPouch(transactions: Transaction[], categoryId: string): number {
  return transactions.filter((t) => t.categoryId === categoryId).length;
}

// Why a pouch can't be deleted right now, or null if it can. A pouch in
// use is never deleted, so nothing is left pointing at a pouch that's gone.
export function pouchDeleteBlock(data: SaveFile, categoryId: string): string | null {
  const entries = entriesInPouch(data.transactions, categoryId);
  if (entries > 0) {
    const uses = entries === 1 ? "1 entry uses" : `${entries} entries use`;
    return `${uses} this pouch. Move or delete them first, or rename the pouch instead.`;
  }
  const repeats = data.recurring.filter((r) => r.categoryId === categoryId).length;
  if (repeats > 0) {
    const uses = repeats === 1 ? "A repeating entry uses" : `${repeats} repeating entries use`;
    return `${uses} this pouch. Stop or change them first (Ledger → Repeating entries).`;
  }
  return null;
}

// One logbook stamp per day you record something.
function stamped(logbookDays: string[], today: string): string[] {
  return logbookDays.includes(today) ? logbookDays : [...logbookDays, today];
}

export function ledgerReducer(state: SaveFile, action: LedgerAction): SaveFile {
  switch (action.type) {
    case "addTransaction":
    case "addTransactions": {
      const added = action.type === "addTransaction" ? [action.transaction] : action.transactions;
      return {
        ...state,
        transactions: [...state.transactions, ...added],
        logbookDays: stamped(state.logbookDays, action.today),
      };
    }

    case "addRepeating":
      // Catch up straight away: an entry dated months ago already has
      // later ones due, and adding them now means one save instead of two.
      return applyRecurring(
        {
          ...state,
          transactions: [...state.transactions, action.transaction],
          recurring: [...state.recurring, action.rule],
          logbookDays: stamped(state.logbookDays, action.today),
        },
        action.today,
      );

    case "updateRecurring":
      return {
        ...state,
        recurring: state.recurring.map((r) => (r.id === action.rule.id ? action.rule : r)),
      };

    case "deleteRecurring":
      return { ...state, recurring: state.recurring.filter((r) => r.id !== action.id) };

    case "runRecurring":
      // Entries the app adds by itself earn no logbook stamp: stamps are
      // for the days YOU record something.
      return applyRecurring(state, action.today);

    case "updateTransaction":
      return {
        ...state,
        transactions: state.transactions.map((t) =>
          t.id === action.transaction.id ? action.transaction : t,
        ),
      };

    case "deleteTransaction":
      return {
        ...state,
        transactions: state.transactions.filter((t) => t.id !== action.id),
      };

    case "addCategory":
      return { ...state, categories: [...state.categories, action.category] };

    case "updateCategory":
      return {
        ...state,
        categories: state.categories.map((c) =>
          c.id === action.category.id ? action.category : c,
        ),
      };

    case "deleteCategory":
      // Safety net: the page checks this first and explains why.
      if (pouchDeleteBlock(state, action.id)) return state;
      return {
        ...state,
        categories: state.categories.filter((c) => c.id !== action.id),
      };

    case "addQuest":
      return { ...state, quests: [...state.quests, action.quest] };

    case "updateQuest":
      return {
        ...state,
        quests: state.quests.map((q) => (q.id === action.quest.id ? action.quest : q)),
      };

    case "deleteQuest":
      return { ...state, quests: state.quests.filter((q) => q.id !== action.id) };

    case "moveQuestGold": {
      const quest = state.quests.find((q) => q.id === action.id);
      if (!quest) return state;
      // Safety net: the page checks this first and explains why.
      if (questMoveBlock(quest, action.cents)) return state;
      const savedCents = quest.savedCents + action.cents;
      return {
        ...state,
        quests: state.quests.map((q) => (q === quest ? { ...quest, savedCents } : q)),
      };
    }

    case "setShowRewards":
      return { ...state, settings: { ...state.settings, showRewards: action.value } };

    case "replaceAll":
      return action.data;
  }
}
