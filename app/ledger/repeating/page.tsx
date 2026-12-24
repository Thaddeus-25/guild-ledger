"use client";

import Link from "next/link";
import { useState } from "react";
import EntryRow, { pouchNameOf } from "@/components/EntryRow";
import PixelPanel from "@/components/PixelPanel";
import RecurringForm from "@/components/RecurringForm";
import { useLedger } from "@/lib/LedgerContext";
import { formatCents } from "@/lib/money";
import { repeatSummary } from "@/lib/recurring";
import type { RecurringRule } from "@/lib/types";
import styles from "./repeating.module.css";

// /ledger/repeating — every repeating entry, with Edit and Stop.
export default function RepeatingPage() {
  const { data, dispatch } = useLedger();
  const [editingId, setEditingId] = useState<string | null>(null);

  function handleStop(rule: RecurringRule, pouchName: string) {
    const sure = window.confirm(
      `Stop repeating ${formatCents(rule.amountCents)} in ${pouchName}? Entries already in the ledger stay.`,
    );
    if (sure) dispatch({ type: "deleteRecurring", id: rule.id });
  }

  return (
    <>
      <h1 className="page-title">Repeating entries</h1>
      <p className="page-subtitle">Entries the ledger adds for you when they&apos;re due</p>

      <PixelPanel>
        {data.recurring.length === 0 ? (
          <p className={styles.empty}>
            Nothing repeats yet. Tick &quot;Repeat this entry&quot; when you record rent, a
            subscription or your wages.
          </p>
        ) : (
          <ul className={styles.list}>
            {data.recurring.map((rule) => {
              const pouch = data.categories.find((c) => c.id === rule.categoryId);
              const pouchName = pouchNameOf(pouch);

              if (editingId === rule.id) {
                return (
                  <li key={rule.id} className={styles.editing}>
                    <RecurringForm rule={rule} onDone={() => setEditingId(null)} />
                  </li>
                );
              }
              return (
                <EntryRow
                  key={rule.id}
                  pouch={pouch}
                  type={rule.type}
                  amountCents={rule.amountCents}
                  meta={
                    <>
                      {repeatSummary(rule)}
                      {rule.note && ` · ${rule.note}`}
                    </>
                  }
                >
                  <button
                    type="button"
                    className="button button-quiet"
                    onClick={() => setEditingId(rule.id)}
                    aria-label={`Edit repeating ${pouchName} entry`}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="button button-quiet"
                    onClick={() => handleStop(rule, pouchName)}
                    aria-label={`Stop repeating ${pouchName} entry`}
                  >
                    Stop
                  </button>
                </EntryRow>
              );
            })}
          </ul>
        )}

        <Link href="/ledger" className="button button-quiet">
          Back to the Ledger
        </Link>
      </PixelPanel>
    </>
  );
}
