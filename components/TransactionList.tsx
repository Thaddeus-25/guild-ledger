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
};

export default function TransactionList({
  transactions,
  showActions,
  emptyMessage = "No entries this month yet.",
}: TransactionListProps) {
  const { data, dispatch } = useLedger();

  if (transactions.length === 0) {
    return <p className={styles.empty}>{emptyMessage}</p>;
  }

  function handleDelete(entry: Transaction, pouchName: string) {
    const sure = window.confirm(
      `Delete this entry? ${formatCents(entry.amountCents)} in ${pouchName} on ${formatDay(entry.date)}.`,
    );
    if (sure) dispatch({ type: "deleteTransaction", id: entry.id });
  }

  return (
    <ul className={styles.list}>
      {transactions.map((entry) => {
        const pouch = data.categories.find((c) => c.id === entry.categoryId);
        const pouchName = pouchNameOf(pouch);

        return (
          <EntryRow
            key={entry.id}
            pouch={pouch}
            type={entry.type}
            amountCents={entry.amountCents}
            meta={
              <>
                {formatDay(entry.date)}
                {entry.recurringId && " · Repeating"}
                {entry.note && ` · ${entry.note}`}
              </>
            }
          >
            {showActions && (
              <>
                <Link
                  href={`/ledger/${entry.id}?from=/ledger`}
                  className="button button-quiet"
                  aria-label={`Edit ${pouchName} entry from ${formatDay(entry.date)}`}
                >
                  Edit
                </Link>
                <button
                  type="button"
                  className="button button-quiet"
                  onClick={() => handleDelete(entry, pouchName)}
                  aria-label={`Delete ${pouchName} entry from ${formatDay(entry.date)}`}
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
