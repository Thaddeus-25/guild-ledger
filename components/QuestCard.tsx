"use client";

import { useId, useState } from "react";
import AmountInput from "./AmountInput";
import { fieldErrors } from "./fieldErrors";
import QuestBar from "./QuestBar";
import { useLedger } from "@/lib/LedgerContext";
import { validateQuestMove } from "@/lib/quests";
import type { Quest } from "@/lib/types";
import styles from "./QuestCard.module.css";

type QuestCardProps = {
  quest: Quest;
  onEdit: () => void;
  onDelete: () => void;
};

// One quest on the Quests page: its progress bar, a box for moving gold
// in or out, and Edit / Delete.
export default function QuestCard({ quest, onEdit, onDelete }: QuestCardProps) {
  const { dispatch } = useLedger();
  const formId = useId();
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string | undefined>();
  const errs = fieldErrors(formId, { amount: error });

  function move(direction: "in" | "out") {
    const result = validateQuestMove(quest, amount, direction);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    dispatch({ type: "moveQuestGold", id: quest.id, cents: result.cents });
    setAmount("");
    setError(undefined);
  }

  return (
    <div className={styles.card}>
      <QuestBar quest={quest} />

      <div className={styles.move}>
        <label className="field-label" htmlFor={`${formId}-amount`}>
          Gold to move, in dollars
        </label>
        <AmountInput
          id={`${formId}-amount`}
          className={`field-input ${styles.amount}`}
          sheetTitle={`Gold for ${quest.name}`}
          placeholder="e.g. 25"
          value={amount}
          onChange={setAmount}
          {...errs.props("amount")}
        />
        {errs.message("amount")}
      </div>
      <div className={styles.actions}>
        <button type="button" className="button" onClick={() => move("in")}>
          Add gold
        </button>
        <button
          type="button"
          className="button button-quiet"
          onClick={() => move("out")}
          disabled={quest.savedCents === 0}
        >
          Take out
        </button>
        <button
          type="button"
          className={`button button-quiet ${styles.edit}`}
          onClick={onEdit}
          aria-label={`Edit ${quest.name}`}
        >
          Edit
        </button>
        <button
          type="button"
          className="button button-quiet"
          onClick={onDelete}
          aria-label={`Delete ${quest.name}`}
        >
          Delete
        </button>
      </div>
    </div>
  );
}
