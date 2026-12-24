// The shapes of all the data the app saves.

export type EntryType = "income" | "expense";

// Every pixel icon the app can draw. "as const" keeps the exact names,
// so IconName below only accepts these 12 words.
export const ICON_NAMES = [
  "coin",
  "gem",
  "bread",
  "house",
  "boot",
  "mug",
  "potion",
  "scroll",
  "chest",
  "heart",
  "book",
  "sword",
  // Added 2026-10-30: everyday spending
  "apple",
  "candle",
  "bucket",
  "hammer",
  "cloak",
  "soap",
  // Getting around and staying in touch
  "horse",
  "cart",
  "lantern",
  "crystal",
  "bird",
  // Health and wellbeing
  "herb",
  "cross",
  "dumbbell",
  "bed",
  // Fun and treats
  "lute",
  "dice",
  "cake",
  "teacup",
  "mask",
  // People and giving
  "gift",
  "paw",
  "baby",
  "hands",
  "quill",
  // Bills
  "key",
  "shield",
  "crown",
  "chain",
  "hourglass",
  // Income
  "anvil",
  "bag",
  "wheat",
  "ring",
  "arrow",
  "star",
  // Goals (for Quests later)
  "map",
  "flag",
  "trophy",
  "compass",
] as const;

export type IconName = (typeof ICON_NAMES)[number];

// A Coin Pouch (category).
export interface Category {
  id: string;
  name: string;
  type: EntryType; // can't change after the pouch is created
  icon: IconName;
  monthlyLimitCents?: number; // expense pouches only; missing = no limit
  // Limits for single months that differ from the usual one, by month:
  // { "2026-12": 30000 } means $300 in December 2026 only.
  monthLimits?: Record<string, number>;
}

// One ledger entry (transaction).
export interface Transaction {
  id: string;
  type: EntryType;
  amountCents: number; // always a positive whole number: 1250 = $12.50
  date: string; // "YYYY-MM-DD" on the user's own calendar
  categoryId: string; // the id of the Category it belongs to
  note?: string;
  recurringId?: string; // set when the entry belongs to a repeating entry (see RecurringRule)
}

// How often a repeating entry comes round.
export const REPEAT_EVERY = ["week", "2weeks", "month", "year"] as const;
export type RepeatEvery = (typeof REPEAT_EVERY)[number];

// A repeating entry, like rent or a paycheck. The app adds a real ledger
// entry each time one comes due (see lib/recurring.ts).
export interface RecurringRule {
  id: string;
  type: EntryType;
  amountCents: number;
  categoryId: string;
  note?: string;
  every: RepeatEvery;
  startDate: string; // the first entry's date; its day of the month is the one to aim for
  nextDate: string; // the next date an entry is due
}

// A Quest: a savings goal, like "Save $500 for a new cloak". The gold in
// it is a tally you move in and out by hand; it isn't a ledger entry and
// doesn't change a month's totals.
export interface Quest {
  id: string;
  name: string;
  icon: IconName;
  targetCents: number; // the goal
  savedCents: number; // put aside so far; 0 or more, and may pass the goal
}

// Everything the app stores, saved as one piece.
export interface SaveFile {
  // 2 since repeating entries were added. Version 1 saves are still read
  // (see validateSaveFile); an app too old to know version 2 refuses the
  // file instead of quietly dropping the parts it doesn't understand.
  version: 2;
  categories: Category[];
  transactions: Transaction[];
  recurring: RecurringRule[];
  quests: Quest[];
  logbookDays: string[]; // "YYYY-MM-DD" days when an entry was recorded
  settings: { showRewards: boolean };
}
