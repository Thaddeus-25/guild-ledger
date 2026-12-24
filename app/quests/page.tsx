"use client";

import { useState } from "react";
import PixelPanel from "@/components/PixelPanel";
import QuestCard from "@/components/QuestCard";
import QuestForm from "@/components/QuestForm";
import { useLedger } from "@/lib/LedgerContext";
import { formatCents } from "@/lib/money";
import type { Quest } from "@/lib/types";
import styles from "./quests.module.css";

// Which form is open: starting a quest, editing one, or none.
type OpenForm = { mode: "add" } | { mode: "edit"; id: string } | null;

export default function QuestsPage() {
  const { data, dispatch } = useLedger();
  const [openForm, setOpenForm] = useState<OpenForm>(null);

  function handleDelete(quest: Quest) {
    const holds = quest.savedCents > 0 ? ` It holds ${formatCents(quest.savedCents)}.` : "";
    if (window.confirm(`Delete the quest "${quest.name}"?${holds}`)) {
      dispatch({ type: "deleteQuest", id: quest.id });
    }
  }

  return (
    <>
      <h1 className="page-title">Quests</h1>
      <p className="page-subtitle">Savings goals to work towards</p>

      <PixelPanel>
        <p className={styles.blurb}>
          Start a quest for something you&apos;re saving up for, then add gold to it whenever you
          put some aside. Quest gold is a tally you keep here: it doesn&apos;t add entries to the
          Ledger or change your month&apos;s totals.
        </p>

        {data.quests.length === 0 && openForm === null && (
          <p className={styles.empty}>No quests yet.</p>
        )}

        {data.quests.map((quest) =>
          openForm?.mode === "edit" && openForm.id === quest.id ? (
            <QuestForm key={quest.id} initial={quest} onDone={() => setOpenForm(null)} />
          ) : (
            <QuestCard
              key={quest.id}
              quest={quest}
              onEdit={() => setOpenForm({ mode: "edit", id: quest.id })}
              onDelete={() => handleDelete(quest)}
            />
          ),
        )}

        {openForm?.mode === "add" ? (
          <QuestForm onDone={() => setOpenForm(null)} />
        ) : (
          <button type="button" className={`button ${styles.add}`} onClick={() => setOpenForm({ mode: "add" })}>
            + Start a quest
          </button>
        )}
      </PixelPanel>
    </>
  );
}
