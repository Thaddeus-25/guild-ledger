"use client";

import { useId, useState } from "react";
import AmountInput from "./AmountInput";
import { fieldErrors } from "./fieldErrors";
import IconPicker from "./IconPicker";
import { formatMonth } from "@/lib/dates";
import { newId } from "@/lib/ids";
import { useLedger } from "@/lib/LedgerContext";
import { centsToInput } from "@/lib/money";
import type { Category, EntryType, IconName } from "@/lib/types";
import { validateCategoryInput, type CategoryErrors } from "@/lib/validation";
import styles from "./CategoryForm.module.css";

type CategoryFormProps = {
  type: EntryType;
  initial?: Category; // given when editing, missing when adding
  onDone: () => void; // called after saving or cancelling
};

export default function CategoryForm({ type, initial, onDone }: CategoryFormProps) {
  const { data, dispatch, selectedMonth } = useLedger();
  const formId = useId(); // unique ids, so each label points at the right input

  // "Controlled inputs": React state holds what's in each box.
  const [name, setName] = useState(initial?.name ?? "");
  const [icon, setIcon] = useState<IconName>(
    initial?.icon ?? (type === "income" ? "coin" : "chest"),
  );
  const [limit, setLimit] = useState(
    initial?.monthlyLimitCents ? centsToInput(initial.monthlyLimitCents) : "",
  );
  // A different limit for the month chosen at the top of the page. The
  // month is fixed when the form opens (useState keeps its first value),
  // so changing the page's month can't re-aim a limit already typed in.
  const [month] = useState(selectedMonth);
  const [monthLimit, setMonthLimit] = useState(() => {
    const cents = initial?.monthLimits?.[month];
    return cents ? centsToInput(cents) : "";
  });
  const [errors, setErrors] = useState<CategoryErrors>({});
  const errs = fieldErrors(formId, errors);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); // stop the browser from reloading the page

    const result = validateCategoryInput(
      { name, type, icon, limit, month, monthLimit },
      data.categories,
      initial?.id,
    );
    if (!result.ok) {
      setErrors(result.errors); // keep what they typed; just show the problems
      return;
    }

    if (initial) {
      dispatch({ type: "updateCategory", category: { id: initial.id, ...result.value } });
    } else {
      dispatch({ type: "addCategory", category: { id: newId(), ...result.value } });
    }
    onDone();
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <div className="field">
        <label className="field-label" htmlFor={`${formId}-name`}>
          Pouch name
        </label>
        <input
          id={`${formId}-name`}
          className="field-input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
          autoFocus
          {...errs.props("name")}
        />
        {errs.message("name")}
      </div>

      {type === "expense" && (
        <>
          <LimitField
            id={`${formId}-limit`}
            label="Monthly limit (optional)"
            hint="Leave empty for no limit."
            placeholder="e.g. 200"
            value={limit}
            onChange={setLimit}
            error={errors.limit}
          />
          <LimitField
            id={`${formId}-monthLimit`}
            label={`Limit for ${formatMonth(month)} only (optional)`}
            hint="Leave empty to use the monthly limit above. For another month, cancel, change the month at the top of the page, then edit again."
            placeholder="e.g. 300"
            value={monthLimit}
            onChange={setMonthLimit}
            error={errors.monthLimit}
          />
        </>
      )}

      <IconPicker name={`${formId}-icon`} value={icon} onChange={setIcon} />

      <div className={styles.actions}>
        <button type="submit" className="button">
          {initial ? "Save pouch" : "Add pouch"}
        </button>
        <button type="button" className="button button-quiet" onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  );
}

type LimitFieldProps = {
  id: string;
  label: string;
  hint: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
};

// One optional amount box with a hint under its label. The input points
// at both the hint and (when there is one) the error, so screen readers
// read them out together.
function LimitField({ id, label, hint, placeholder, value, onChange, error }: LimitFieldProps) {
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <span className="field-hint" id={`${id}-hint`}>
        {hint}
      </span>
      <AmountInput
        id={id}
        className="field-input"
        sheetTitle={label}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-hint ${id}-error` : `${id}-hint`}
      />
      {error && (
        <p id={`${id}-error`} className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}
