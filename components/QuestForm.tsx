"use client";

import { useId, useState } from "react";
import AmountInput from "./AmountInput";
import { fieldErrors } from "./fieldErrors";
import IconPicker from "./IconPicker";
import { newId } from "@/lib/ids";
import { useLedger } from "@/lib/LedgerContext";
import { centsToInput } from "@/lib/money";
import type { IconName, Quest } from "@/lib/types";
import { validateQuestInput, type QuestErrors } from "@/lib/validation";
import styles from "./CategoryForm.module.css";

type QuestFormProps = {
  initial?: Quest; // given when editing, missing when starting a new quest
  onDone: () => void; // called after saving or cancelling
};

export default function QuestForm({ initial, onDone }: QuestFormProps) {
  const { dispatch } = useLedger();
  const formId = useId();
  const [name, setName] = useState(initial?.name ?? "");
  const [target, setTarget] = useState(initial ? centsToInput(initial.targetCents) : "");
  const [icon, setIcon] = useState<IconName>(initial?.icon ?? "flag");
  const [errors, setErrors] = useState<QuestErrors>({});
  const errs = fieldErrors(formId, errors);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = validateQuestInput({ name, icon, target });
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    if (initial) {
      // Spreading `initial` first keeps its id and the gold already saved.
      dispatch({ type: "updateQuest", quest: { ...initial, ...result.value } });
    } else {
      dispatch({ type: "addQuest", quest: { id: newId(), savedCents: 0, ...result.value } });
    }
    onDone();
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <div className="field">
        <label className="field-label" htmlFor={`${formId}-name`}>
          Quest name
        </label>
        <input
          id={`${formId}-name`}
          className="field-input"
          placeholder="e.g. A new cloak"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
          autoFocus
          {...errs.props("name")}
        />
        {errs.message("name")}
      </div>

      <div className="field">
        <label className="field-label" htmlFor={`${formId}-target`}>
          Gold to save, in dollars
        </label>
        <AmountInput
          id={`${formId}-target`}
          className="field-input"
          sheetTitle="Gold to save"
          placeholder="e.g. 500"
          value={target}
          onChange={setTarget}
          {...errs.props("target")}
        />
        {errs.message("target")}
      </div>

      <IconPicker name={`${formId}-icon`} value={icon} onChange={setIcon} />

      <div className={styles.actions}>
        <button type="submit" className="button">
          {initial ? "Save quest" : "Start quest"}
        </button>
        <button type="button" className="button button-quiet" onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  );
}
