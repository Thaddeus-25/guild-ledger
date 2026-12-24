"use client";

import Link from "next/link";
import EntryRow, { pouchNameOf } from "./EntryRow";
import { formatDay } from "@/lib/dates";
import { useLedger } from "@/lib/LedgerContext";
import { formatCents } from "@/lib/money";
import type { Transaction } from "@/lib/types";
import styles from "./TransactionList.module.css";

type TransactionListProps = {
  transactions: Transaction[]; // already filtered and sorted
  showActions: boolean; // Edit / Delete buttons
  emptyMessage?: string;
  showYear?: boolean; // "Oct 5, 2026" instead of "Oct 5", for lists across months
};

export default function TransactionList({
  transactions,
  showActions,
  emptyMessage = "No entries this month yet.",
  showYear = false,
}: TransactionListProps) {
  const { data, dispatch } = useLedger();
  // Only an entry whose repeating entry still exists is labelled
  // "Repeating": stopping one keeps its past entries.
  const liveRules = new Set(data.recurring.map((rule) => rule.id));

  if (transactions.length === 0) {
    return <p className={styles.empty}>{emptyMessage}</p>;
  }

  function handleDelete(entry: Transaction, pouchName: string, day: string) {
    const sure = window.confirm(
      `Delete this entry? ${formatCents(entry.amountCents)} in ${pouchName} on ${day}.`,
    );
    if (sure) dispatch({ type: "deleteTransaction", id: entry.id });
  }

  return (
    <ul className={styles.list}>
      {transactions.map((entry) => {
        const pouch = data.categories.find((c) => c.id === entry.categoryId);
        const pouchName = pouchNameOf(pouch);
        const day = formatDay(entry.date, showYear);

        return (
          <EntryRow
            key={entry.id}
            pouch={pouch}
            type={entry.type}
            amountCents={entry.amountCents}
            meta={
              <>
                {day}
                {entry.recurringId && liveRules.has(entry.recurringId) && " · Repeating"}
                {entry.note && ` · ${entry.note}`}
              </>
            }
          >
            {showActions && (
              <>
                <Link
                  href={`/ledger/${entry.id}?from=/ledger`}
                  className="button button-quiet"
                  aria-label={`Edit ${pouchName} entry from ${day}`}
                >
                  Edit
                </Link>
                <button
                  type="button"
                  className="button button-quiet"
                  onClick={() => handleDelete(entry, pouchName, day)}
                  aria-label={`Delete ${pouchName} entry from ${day}`}
                >
                  Delete
                </button>
              </>
            )}
          </EntryRow>
        );
      })}
    </ul>
  );
}
