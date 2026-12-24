// Guild badges: optional rewards for things you've done with the ledger.
// They're worked out fresh from the saved data and never stored, so there
// is nothing to keep in step. Unlike Logbook stamps, that means a badge
// can go away again: deleting your only Quest takes "Quest Giver" with it.
// Tone rule: a badge marks keeping records and using the app's tools. No
// badge depends on how much was earned, spent or kept under a limit.

import { addDays } from "./calendar";
import { monthOf } from "./dates";
import { questProgress } from "./quests";
import type { IconName, SaveFile } from "./types";

export interface Badge {
  id: string;
  name: string;
  icon: IconName;
  how: string; // what earns it
  earned: boolean;
}

// The longest run of days in a row among "YYYY-MM-DD" dates.
export function longestStreak(days: string[]): number {
  // "YYYY-MM-DD" text sorts in date order. The Set drops repeated days.
  const sorted = [...new Set(days)].sort();

  let longest = 0;
  let run = 0;
  sorted.forEach((day, i) => {
    // addDays knows about month and year ends, so Dec 31 + 1 is Jan 1.
    run = i > 0 && day === addDays(sorted[i - 1], 1) ? run + 1 : 1;
    longest = Math.max(longest, run);
  });
  return longest;
}

// Every badge, earned or not, in a fixed order.
export function badgesFor(data: SaveFile): Badge[] {
  const months = new Set(data.transactions.map((t) => monthOf(t.date)));
  const hasLimit = data.categories.some(
    (c) => c.monthlyLimitCents !== undefined || c.monthLimits !== undefined,
  );

  return [
    {
      id: "first-entry",
      name: "First Mark",
      icon: "quill",
      how: "Record your first entry.",
      earned: data.transactions.length >= 1,
    },
    {
      id: "hundred-entries",
      name: "Thick Ledger",
      icon: "book",
      how: "Record 100 entries.",
      earned: data.transactions.length >= 100,
    },
    {
      id: "week-streak",
      name: "Seven-Day Scribe",
      icon: "candle",
      how: "Record an entry on 7 days in a row.",
      earned: longestStreak(data.logbookDays) >= 7,
    },
    {
      id: "twelve-months",
      name: "Four Seasons",
      icon: "hourglass",
      how: "Have entries in 12 different months.",
      earned: months.size >= 12,
    },
    {
      id: "limit-set",
      name: "Pouch Warden",
      icon: "shield",
      how: "Set a limit on a Coin Pouch.",
      earned: hasLimit,
    },
    {
      id: "repeating",
      name: "Clockwork Clerk",
      icon: "anvil",
      how: "Set up a repeating entry.",
      earned: data.recurring.length >= 1,
    },
    {
      id: "quest-started",
      name: "Quest Giver",
      icon: "map",
      how: "Start a Quest.",
      earned: data.quests.length >= 1,
    },
    {
      id: "quest-complete",
      name: "Quest Complete",
      icon: "trophy",
      how: "Fill a Quest all the way to its goal.",
      earned: data.quests.some((quest) => questProgress(quest).done),
    },
  ];
}
