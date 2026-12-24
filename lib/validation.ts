// Checks what someone typed into a form. Each function returns either
// clean data ready to save, or one friendly message per problem field.

import { withMonthLimit } from "./budget";
import { isValidDate } from "./dates";
import { parseAmount } from "./money";
import type { Category, EntryType, IconName, Quest, Transaction } from "./types";

// ---------- Coin Pouch form ----------

// Form inputs are always text, so the limit is a string here.
export interface CategoryInput {
  name: string;
  type: EntryType;
  icon: IconName;
  limit: string;
  // A different limit for one month only. Both are left out by forms
  // that don't offer it; a blank monthLimit means "use the usual limit".
  month?: string; // "2026-12"
  monthLimit?: string;
}

export type CategoryErrors = { name?: string; limit?: string; monthLimit?: string };

export type CategoryResult =
  | { ok: true; value: Omit<Category, "id"> }
  | { ok: false; errors: CategoryErrors };

export function validateCategoryInput(
  input: CategoryInput,
  categories: Category[],
  editingId?: string, // the pouch being edited, so it doesn't clash with itself
): CategoryResult {
  const errors: CategoryErrors = {};
  const name = input.name.trim();

  if (name === "") {
    errors.name = "Give the pouch a name.";
  } else if (name.length > 30) {
    errors.name = "Keep the name to 30 characters or fewer.";
  } else {
    const clash = categories.find(
      (c) =>
        c.id !== editingId &&
        c.type === input.type &&
        c.name.toLowerCase() === name.toLowerCase(),
    );
    if (clash) errors.name = `You already have a pouch called ${clash.name}.`;
  }

  // Only expense pouches have limits. A blank limit means "no limit",
  // and a blank month limit means "use the usual limit this month".
  let monthlyLimitCents: number | undefined;
  // The pouch's other months keep their limits; only input.month changes.
  let monthLimits = categories.find((c) => c.id === editingId)?.monthLimits;
  if (input.type === "expense") {
    const limit = parseOptionalAmount(input.limit);
    if (limit.ok) monthlyLimitCents = limit.cents;
    else errors.limit = limit.error;

    if (input.month !== undefined) {
      const monthLimit = parseOptionalAmount(input.monthLimit ?? "");
      if (monthLimit.ok) monthLimits = withMonthLimit(monthLimits, input.month, monthLimit.cents);
      else errors.monthLimit = monthLimit.error;
    }
  }

  if (errors.name || errors.limit || errors.monthLimit) return { ok: false, errors };
  return {
    ok: true,
    value: { name, type: input.type, icon: input.icon, monthlyLimitCents, monthLimits },
  };
}

// An amount box that may be left empty: blank gives no cents at all.
function parseOptionalAmount(text: string): { ok: true; cents?: number } | { ok: false; error: string } {
  return text.trim() === "" ? { ok: true } : parseAmount(text);
}

// ---------- Quest form ----------

export interface QuestInput {
  name: string;
  icon: IconName;
  target: string;
}

export type QuestErrors = { name?: string; target?: string };

export type QuestResult =
  | { ok: true; value: Pick<Quest, "name" | "icon" | "targetCents"> }
  | { ok: false; errors: QuestErrors };

export function validateQuestInput(input: QuestInput): QuestResult {
  const errors: QuestErrors = {};
  const name = input.name.trim();

  if (name === "") errors.name = "Give the quest a name.";
  else if (name.length > 40) errors.name = "Keep the name to 40 characters or fewer.";

  const target = parseAmount(input.target);
  if (!target.ok) errors.target = target.error;

  if (!target.ok || errors.name) return { ok: false, errors };
  return { ok: true, value: { name, icon: input.icon, targetCents: target.cents } };
}

// ---------- Ledger entry form ----------

export interface TransactionInput {
  type: EntryType;
  amount: string;
  date: string;
  categoryId: string;
  note: string;
}

export type TransactionErrors = {
  amount?: string;
  date?: string;
  categoryId?: string;
  note?: string;
};

export type TransactionResult =
  | { ok: true; value: Omit<Transaction, "id"> }
  | { ok: false; errors: TransactionErrors };

export function validateTransactionInput(
  input: TransactionInput,
  categories: Category[],
): TransactionResult {
  const errors: TransactionErrors = {};

  const amount = parseAmount(input.amount);
  if (!amount.ok) errors.amount = amount.error;

  if (!isValidDate(input.date)) errors.date = "Pick a date.";

  // The pouch must exist AND match the entry's type (no income in Provisions).
  const pouch = categories.find((c) => c.id === input.categoryId);
  if (!pouch || pouch.type !== input.type) errors.categoryId = "Choose a pouch.";

  const note = input.note.trim();
  if (note.length > 200) errors.note = "Keep the note to 200 characters or fewer.";

  if (!amount.ok || Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: {
      type: input.type,
      amountCents: amount.cents,
      date: input.date,
      categoryId: input.categoryId,
      note: note === "" ? undefined : note,
    },
  };
}
