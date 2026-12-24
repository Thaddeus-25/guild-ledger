// Quests: savings goals. Like the budget maths, everything here is
// worked out from the saved numbers; none of it is stored.

import { BAR_SEGMENTS } from "./budget";
import { formatCents, MAX_AMOUNT_CENTS, parseAmount } from "./money";
import type { Quest } from "./types";

export interface QuestProgress {
  done: boolean; // the goal has been reached
  filled: number; // how many of the bar's 10 segments to fill
  text: string; // the words under the bar
}

export function questProgress(quest: Quest): QuestProgress {
  const done = quest.savedCents >= quest.targetCents;
  return {
    done,
    // Rounded DOWN, so the bar only looks full when the goal is reached.
    filled: Math.min(BAR_SEGMENTS, Math.floor((quest.savedCents * BAR_SEGMENTS) / quest.targetCents)),
    text: done
      ? `Quest complete! ${formatCents(quest.savedCents)} saved`
      : `${formatCents(quest.savedCents)} of ${formatCents(quest.targetCents)} saved · ${formatCents(quest.targetCents - quest.savedCents)} to go`,
  };
}

// Why gold can't be moved, or null if it can. `cents` is positive to put
// gold in and negative to take it out. A quest never holds less than
// nothing, or more than the app's largest amount.
export function questMoveBlock(quest: Quest, cents: number): string | null {
  const savedCents = quest.savedCents + cents;
  if (savedCents < 0) return `This quest only holds ${formatCents(quest.savedCents)}.`;
  if (savedCents > MAX_AMOUNT_CENTS) return `A quest can hold ${formatCents(MAX_AMOUNT_CENTS)} at most.`;
  return null;
}

export type QuestMove = { ok: true; cents: number } | { ok: false; error: string };

// Checks an amount typed into a quest's "add gold / take out" box.
// The answer's cents are negative when taking gold out.
export function validateQuestMove(quest: Quest, amount: string, direction: "in" | "out"): QuestMove {
  const parsed = parseAmount(amount);
  if (!parsed.ok) return parsed;
  const cents = direction === "in" ? parsed.cents : -parsed.cents;
  const error = questMoveBlock(quest, cents);
  return error ? { ok: false, error } : { ok: true, cents };
}
