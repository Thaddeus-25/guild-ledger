"use client";

import { useId, useState } from "react";
import AmountInput from "./AmountInput";
import { fieldErrors } from "./fieldErrors";
import PouchPicker from "./PouchPicker";
import { monthOf } from "@/lib/dates";
import { useLedger } from "@/lib/LedgerContext";
import { centsToInput } from "@/lib/money";
import type { RecurringRule } from "@/lib/types";
import { validateTransactionInput, type TransactionErrors } from "@/lib/validation";
import styles from "./TransactionForm.module.css";

type RecurringFormProps = {
  rule: RecurringRule;
  onDone: () => void; // called after saving or cancelling
};

// Changes what a repeating entry adds from now on: the amount, pouch and
// note. Its rhythm stays as it is (to change that, stop it and record a
// new one). Entries already in the ledger aren't touched.
export default function RecurringForm({ rule, onDone }: RecurringFormProps) {
  const { data, dispatch } = useLedger();
  const formId = useId();
  const [amount, setAmount] = useState(centsToInput(rule.amountCents));
  const [categoryId, setCategoryId] = useState(rule.categoryId);
  const [note, setNote] = useState(rule.note ?? "");
  const [errors, setErrors] = useState<TransactionErrors>({});
  const errs = fieldErrors(formId, errors);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // The same checks as a normal entry, dated on the next due date.
    const result = validateTransactionInput(
      { type: rule.type, amount, date: rule.nextDate, categoryId, note },
      data.categories,
    );
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    const { amountCents, note: cleanNote } = result.value;
    dispatch({
      type: "updateRecurring",
      rule: { ...rule, amountCents, categoryId, note: cleanNote },
    });
    onDone();
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="field">
        <label className="field-label" htmlFor={`${formId}-amount`}>
          Amount in dollars
        </label>
        <AmountInput
          id={`${formId}-amount`}
          className="field-input"
          sheetTitle="Enter the amount"
          value={amount}
          onChange={setAmount}
          {...errs.props("amount")}
        />
        {errs.message("amount")}
      </div>

      <div className="field">
        <PouchPicker
          id={`${formId}-pouch`}
          type={rule.type}
          pouches={data.categories.filter((c) => c.type === rule.type)}
          transactions={data.transactions}
          month={monthOf(rule.nextDate)}
          value={categoryId}
          onChange={setCategoryId}
          errorId={errs.id("categoryId")}
        />
        {errs.message("categoryId")}
      </div>

      <div className="field">
        <label className="field-label" htmlFor={`${formId}-note`}>
          Note (optional)
        </label>
        <textarea
          id={`${formId}-note`}
          className="field-input"
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          {...errs.props("note")}
        />
        {errs.message("note")}
      </div>

      <div className={styles.actions}>
        <button type="submit" className="button">
          Save changes
        </button>
        <button type="button" className="button button-quiet" onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  );
}
