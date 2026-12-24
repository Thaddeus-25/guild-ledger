"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import AmountInput from "./AmountInput";
import DatePicker from "./DatePicker";
import { fieldErrors } from "./fieldErrors";
import PixelCheckbox from "./PixelCheckbox";
import PouchPicker from "./PouchPicker";
import SplitItems from "./SplitItems";
import { limitHint } from "@/lib/budget";
import { monthOf, todayISO } from "@/lib/dates";
import { newId } from "@/lib/ids";
import { useLedger } from "@/lib/LedgerContext";
import { centsToInput, parseAmount } from "@/lib/money";
import { alreadyDueCount, catchUpHint, REPEAT_LABELS, startRepeating } from "@/lib/recurring";
import { validateSplitEntry, type SplitItem, type SplitItemErrors } from "@/lib/split";
import { REPEAT_EVERY, type EntryType, type RepeatEvery, type Transaction } from "@/lib/types";
import { validateTransactionInput, type TransactionErrors } from "@/lib/validation";
import styles from "./TransactionForm.module.css";

type TransactionFormProps = {
  initial?: Transaction; // given when editing, missing when recording a new entry
  returnTo: string; // the page to go back to afterwards
};

export default function TransactionForm({ initial, returnTo }: TransactionFormProps) {
  const { data, dispatch } = useLedger();
  const router = useRouter();
  const formId = useId();

  // Every box holds TEXT while you type; it becomes cents only on save.
  const [type, setType] = useState<EntryType>(initial?.type ?? "expense");
  const [amount, setAmount] = useState(initial ? centsToInput(initial.amountCents) : "");
  const [date, setDate] = useState(initial?.date ?? todayISO());
  const [categoryId, setCategoryId] = useState(initial?.categoryId ?? "");
  const [note, setNote] = useState(initial?.note ?? "");
  const [errors, setErrors] = useState<TransactionErrors>({});
  // The optional split (new entries only): parts of the amount that go to
  // other pouches. Its errors are kept by item id, so removing an item
  // doesn't move an error onto its neighbour.
  const [splitItems, setSplitItems] = useState<SplitItem[]>([]);
  const [itemErrors, setItemErrors] = useState<Record<string, SplitItemErrors>>({});
  const [splitError, setSplitError] = useState<string | undefined>();
  // Repeating (new entries only, and not together with a split).
  const [repeats, setRepeats] = useState(false);
  const [every, setEvery] = useState<RepeatEvery>("month");
  const canRepeat = !initial && splitItems.length === 0;
  // A first entry dated in the past already has later ones due: they're
  // all added on saving, so say how many before that happens.
  const dueNow = canRepeat && repeats ? alreadyDueCount(date, every, todayISO()) : 0;
  // Set on the first successful save. The page takes a moment to switch,
  // and a double-click in that moment must not record the entry twice.
  // A ref (not state) because it must change instantly, between clicks.
  const saved = useRef(false);

  const pouchesOfType = data.categories.filter((c) => c.type === type);

  // A heads-up when this entry would bring its pouch near or past its
  // limit. Left out for a split, where the amount is shared between pouches.
  const typedAmount = parseAmount(amount);
  const chosenPouch = pouchesOfType.find((p) => p.id === categoryId);
  const limitNote =
    chosenPouch && typedAmount.ok && splitItems.length === 0
      ? limitHint(chosenPouch, data.transactions, monthOf(date), typedAmount.cents, initial?.id)
      : null;

  function changeType(newType: EntryType) {
    setType(newType);
    // A pouch picked for the other type no longer fits, so clear it.
    const chosen = data.categories.find((c) => c.id === categoryId);
    if (chosen && chosen.type !== newType) setCategoryId("");
    // The same goes for each split item's pouch.
    setSplitItems((items) =>
      items.map((item) => {
        const pouch = data.categories.find((c) => c.id === item.categoryId);
        return pouch && pouch.type !== newType ? { ...item, categoryId: "" } : item;
      }),
    );
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saved.current) return;

    const input = { type, amount, date, categoryId, note };

    if (initial) {
      const result = validateTransactionInput(input, data.categories);
      if (!result.ok) {
        setErrors(result.errors);
        return;
      }
      saved.current = true;
      // Spreading `initial` first keeps what the form doesn't edit (its id,
      // and the link to a repeating entry).
      dispatch({ type: "updateTransaction", transaction: { ...initial, ...result.value } });
      router.push(returnTo);
      return;
    }

    // A new entry may be split into several; with no items it's just one.
    const result = validateSplitEntry(input, splitItems, data.categories);
    if (!result.ok) {
      setErrors(result.errors);
      setItemErrors(Object.fromEntries(splitItems.map((item, i) => [item.id, result.itemErrors[i]])));
      setSplitError(result.splitError);
      return;
    }
    if (dueNow > 12) {
      const sure = window.confirm(
        `This date is a while ago. ${catchUpHint(dueNow)} Continue?`,
      );
      if (!sure) return;
    }
    saved.current = true;
    if (canRepeat && repeats) {
      // The first entry is recorded now; the rule adds the later ones.
      dispatch({ type: "addRepeating", ...startRepeating(result.entries[0], every), today: todayISO() });
    } else {
      dispatch({
        type: "addTransactions",
        transactions: result.entries.map((entry) => ({ id: newId(), ...entry })),
        today: todayISO(),
      });
    }
    router.push(returnTo);
  }

  const errs = fieldErrors(formId, errors);

  return (
    <form onSubmit={handleSubmit} noValidate>
      <fieldset className="choice-group">
        <legend className="field-label">Type</legend>
        {(["expense", "income"] as const).map((option) => (
          <label key={option} className="choice">
            <input
              type="radio"
              name={`${formId}-type`}
              value={option}
              checked={type === option}
              onChange={() => changeType(option)}
            />
            <span>{option === "expense" ? "Expense (gold out)" : "Income (gold in)"}</span>
          </label>
        ))}
      </fieldset>

      <div className="field">
        <label className="field-label" htmlFor={`${formId}-amount`}>
          Amount in dollars
        </label>
        <AmountInput
          id={`${formId}-amount`}
          className={`field-input ${styles.amount}`}
          sheetTitle="Enter the amount"
          placeholder="e.g. 12.50"
          value={amount}
          onChange={setAmount}
          {...errs.props("amount")}
        />
        {errs.message("amount")}
      </div>

      <div className="field">
        <DatePicker
          id={`${formId}-date`}
          value={date}
          onChange={setDate}
          errorId={errs.id("date")}
        />
        {errs.message("date")}
      </div>

      <div className="field">
        <PouchPicker
          id={`${formId}-pouch`}
          type={type}
          pouches={pouchesOfType}
          transactions={data.transactions}
          month={monthOf(date)}
          value={categoryId}
          onChange={setCategoryId}
          errorId={errs.id("categoryId")}
          label={splitItems.length > 0 ? "Coin Pouch for the rest" : undefined}
        />
        {errs.message("categoryId")}
        {/* role="status": screen readers read the note out when it appears.
            The <p> stays on the page even when empty, because a note added
            to an element that's already there is announced more reliably. */}
        <p className="field-hint" role="status">
          {limitNote}
        </p>
      </div>

      {!initial && (
        <SplitItems
          id={`${formId}-split`}
          type={type}
          total={amount}
          mainPouch={chosenPouch}
          pouches={pouchesOfType}
          transactions={data.transactions}
          month={monthOf(date)}
          items={splitItems}
          onChange={setSplitItems}
          itemErrors={itemErrors}
          error={splitError}
        />
      )}

      <div className="field">
        <label className="field-label" htmlFor={`${formId}-note`}>
          Note (optional)
        </label>
        <textarea
          id={`${formId}-note`}
          className="field-input"
          rows={2}
          placeholder="e.g. Bread and cheese at the market"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          {...errs.props("note")}
        />
        {errs.message("note")}
      </div>

      {canRepeat && (
        <div className="field">
          <PixelCheckbox checked={repeats} onChange={setRepeats} describedBy={`${formId}-repeat-hint`}>
            Repeat this entry
          </PixelCheckbox>
          <p id={`${formId}-repeat-hint`} className="field-hint">
            For rent, subscriptions or wages. The ledger adds it again by itself each time
            it&apos;s due.
          </p>
          {repeats && (
            <fieldset className={`choice-group ${styles.repeat}`}>
              <legend className="field-label">How often</legend>
              {REPEAT_EVERY.map((option) => (
                <label key={option} className="choice">
                  <input
                    type="radio"
                    name={`${formId}-every`}
                    value={option}
                    checked={every === option}
                    onChange={() => setEvery(option)}
                  />
                  <span>{REPEAT_LABELS[option]}</span>
                </label>
              ))}
            </fieldset>
          )}
          {dueNow > 0 && (
            <p className="field-hint" role="status">
              {catchUpHint(dueNow)}
            </p>
          )}
        </div>
      )}

      {!initial && repeats && splitItems.length > 0 && (
        <p className={`field-hint ${styles.repeatNote}`} role="status">
          A split entry can&apos;t repeat, so this will be recorded once. Remove the split to
          make it repeat.
        </p>
      )}

      {data.recurring.some((rule) => rule.id === initial?.recurringId) && (
        <p className={`field-hint ${styles.repeatNote}`}>
          This entry came from a repeating entry. Changes here only affect this one; to change
          the ones still to come, go to <Link href="/ledger/repeating">Repeating entries</Link>.
        </p>
      )}

      <div className={styles.actions}>
        <button type="submit" className="button">
          {initial ? "Save changes" : splitItems.length > 0 ? "Record entries" : "Record entry"}
        </button>
        <Link href={returnTo} className="button button-quiet">
          Cancel
        </Link>
      </div>
    </form>
  );
}
