"use client";

import { useState } from "react";
import CategoryForm from "@/components/CategoryForm";
import MonthPicker from "@/components/MonthPicker";
import PixelIcon from "@/components/PixelIcon";
import PixelPanel from "@/components/PixelPanel";
import { limitText } from "@/lib/budget";
import { pouchDeleteBlock } from "@/lib/ledgerReducer";
import { useLedger } from "@/lib/LedgerContext";
import type { Category, EntryType } from "@/lib/types";
import styles from "./pouches.module.css";

// Which form is open: adding a pouch of some type, editing one, or none.
type OpenForm = { mode: "add"; type: EntryType } | { mode: "edit"; id: string } | null;

const SECTIONS: { type: EntryType; title: string; blurb: string }[] = [
  { type: "income", title: "Income pouches", blurb: "Where your gold comes from." },
  {
    type: "expense",
    title: "Expense pouches",
    blurb:
      "Where your gold goes. Give a pouch a monthly limit to track it on the Guild Hall. Edit a pouch to give one month (a holiday, say) its own limit.",
  },
];

export default function PouchesPage() {
  const { data, dispatch, selectedMonth } = useLedger();
  const [openForm, setOpenForm] = useState<OpenForm>(null);
  // Why a pouch couldn't be deleted: what still uses it.
  const [blocked, setBlocked] = useState<{ id: string; reason: string } | null>(null);

  function handleDelete(pouch: Category) {
    const reason = pouchDeleteBlock(data, pouch.id);
    if (reason) {
      setBlocked({ id: pouch.id, reason });
      return;
    }
    if (window.confirm(`Delete the ${pouch.name} pouch?`)) {
      dispatch({ type: "deleteCategory", id: pouch.id });
    }
  }

  function startEditing(id: string) {
    setBlocked(null);
    setOpenForm({ mode: "edit", id });
  }

  return (
    <>
      <h1 className="page-title">Coin Pouches</h1>
      <p className="page-subtitle">Your categories and monthly limits</p>

      {/* Limits can differ by month, so the page shows them for one month. */}
      <MonthPicker />

      {SECTIONS.map((section) => {
        const pouches = data.categories.filter((c) => c.type === section.type);
        const adding = openForm?.mode === "add" && openForm.type === section.type;

        return (
          <PixelPanel key={section.type} title={section.title}>
            <p className={styles.blurb}>{section.blurb}</p>

            <ul className={styles.list}>
              {pouches.map((pouch) =>
                openForm?.mode === "edit" && openForm.id === pouch.id ? (
                  <li key={pouch.id}>
                    <CategoryForm
                      type={pouch.type}
                      initial={pouch}
                      onDone={() => setOpenForm(null)}
                    />
                  </li>
                ) : (
                  <li key={pouch.id} className={styles.row}>
                    <PixelIcon name={pouch.icon} />
                    <span className={styles.name}>{pouch.name}</span>
                    {pouch.type === "expense" && (
                      <span className={styles.limit}>
                        {limitText(pouch, selectedMonth)}
                      </span>
                    )}
                    <span className={styles.rowActions}>
                      <button
                        type="button"
                        className="button button-quiet"
                        onClick={() => startEditing(pouch.id)}
                        aria-label={`Edit ${pouch.name}`}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="button button-quiet"
                        onClick={() => handleDelete(pouch)}
                        aria-label={`Delete ${pouch.name}`}
                      >
                        Delete
                      </button>
                    </span>
                    {blocked?.id === pouch.id && (
                      <p className={styles.blocked} role="status">
                        {blocked.reason}
                      </p>
                    )}
                  </li>
                ),
              )}
            </ul>

            {adding ? (
              <CategoryForm type={section.type} onDone={() => setOpenForm(null)} />
            ) : (
              <button
                type="button"
                className="button"
                onClick={() => {
                  setBlocked(null);
                  setOpenForm({ mode: "add", type: section.type });
                }}
              >
                + Add {section.type} pouch
              </button>
            )}
          </PixelPanel>
        );
      })}
    </>
  );
}
