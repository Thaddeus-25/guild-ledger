import PixelIcon from "./PixelIcon";
import { formatCents } from "@/lib/money";
import type { Category, EntryType } from "@/lib/types";
import styles from "./EntryRow.module.css";

type EntryRowProps = {
  pouch: Category | undefined; // missing only if the data is damaged
  type: EntryType;
  amountCents: number;
  meta: React.ReactNode; // the small line under the pouch name
  children?: React.ReactNode; // buttons such as Edit / Delete
};

// What to call an entry's pouch, even when the pouch can't be found.
export function pouchNameOf(pouch: Category | undefined): string {
  return pouch?.name ?? "Unknown pouch";
}

// One row of a list of entries: icon | pouch + details | amount | buttons.
// Used by the Ledger and by the list of repeating entries.
export default function EntryRow({ pouch, type, amountCents, meta, children }: EntryRowProps) {
  const isIncome = type === "income";

  return (
    <li className={styles.row}>
      <PixelIcon name={pouch?.icon ?? "scroll"} />
      <div className={styles.details}>
        <span className={styles.pouch}>{pouchNameOf(pouch)}</span>
        <span className={styles.meta}>{meta}</span>
      </div>
      <div className={isIncome ? styles.income : styles.expense}>
        <span className={styles.amount}>
          {isIncome ? "+" : "−"}
          {formatCents(amountCents)}
        </span>
        {/* Written out too, so the meaning never depends on color or a sign. */}
        <span className={styles.kind}>{isIncome ? "Income" : "Expense"}</span>
      </div>
      {children && <div className={styles.actions}>{children}</div>}
    </li>
  );
}
