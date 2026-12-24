"use client";

import Link from "next/link";
import { useState } from "react";
import MonthPicker from "@/components/MonthPicker";
import PixelCheckbox from "@/components/PixelCheckbox";
import PixelPanel from "@/components/PixelPanel";
import TransactionList from "@/components/TransactionList";
import { entriesSummary, filterEntries, newestFirst } from "@/lib/entries";
import { useLedger } from "@/lib/LedgerContext";
import type { EntryType } from "@/lib/types";
import styles from "./ledger.module.css";

type TypeFilter = "all" | EntryType;

// How many rows to draw at first, and how many more each "Show more" adds.
// "Search every month" can match thousands of entries; drawing them all
// on every keystroke would make typing feel slow.
const PAGE_SIZE = 100;

const TYPE_FILTERS: { value: TypeFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "income", label: "Income" },
  { value: "expense", label: "Expense" },
];

export default function LedgerPage() {
  const { data, selectedMonth } = useLedger();
  const [type, setType] = useState<TypeFilter>("all");
  const [categoryId, setCategoryId] = useState("");
  const [text, setText] = useState("");
  const [everyMonth, setEveryMonth] = useState(false);
  // Goes back to PAGE_SIZE whenever a filter changes.
  const [shownCount, setShownCount] = useState(PAGE_SIZE);

  // The pouches offered in the dropdown follow the Income / Expense choice.
  const pouches = data.categories.filter((c) => type === "all" || c.type === type);

  function changeType(newType: TypeFilter) {
    setType(newType);
    setShownCount(PAGE_SIZE);
    // A pouch of the other type would match nothing, so let go of it.
    const chosen = data.categories.find((c) => c.id === categoryId);
    if (chosen && newType !== "all" && chosen.type !== newType) setCategoryId("");
  }

  // Worked out fresh on every render from the saved entries,
  // so the list can never get out of step with the data.
  const entries = newestFirst(
    filterEntries(data.transactions, data.categories, {
      month: everyMonth ? undefined : selectedMonth,
      type: type === "all" ? undefined : type,
      categoryId: categoryId || undefined,
      text,
    }),
  );
  const narrowed = type !== "all" || categoryId !== "" || text.trim() !== "";
  const hiddenCount = Math.max(0, entries.length - shownCount);
  const when = everyMonth ? "" : " this month";

  return (
    <>
      <h1 className="page-title">The Ledger</h1>
      <p className="page-subtitle">Your income and expense entries</p>

      {!everyMonth && <MonthPicker />}

      <PixelPanel>
        <Link href="/ledger/new?from=/ledger" className="button">
          + Record entry
        </Link>
        <Link href="/ledger/repeating" className="button button-quiet">
          Repeating entries{data.recurring.length > 0 && ` (${data.recurring.length})`}
        </Link>

        <div className={styles.search}>
          <div className="field">
            <label className="field-label" htmlFor="ledger-search">
              Search
            </label>
            <input
              id="ledger-search"
              type="search"
              className="field-input"
              placeholder="A note, pouch or amount"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setShownCount(PAGE_SIZE);
              }}
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="ledger-pouch">
              Coin Pouch
            </label>
            <select
              id="ledger-pouch"
              className="field-input"
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                setShownCount(PAGE_SIZE);
              }}
            >
              <option value="">All pouches</option>
              {pouches.map((pouch) => (
                <option key={pouch.id} value={pouch.id}>
                  {pouch.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <fieldset className="choice-group">
          <legend className="field-label">Show</legend>
          {TYPE_FILTERS.map((option) => (
            <label key={option.value} className="choice">
              <input
                type="radio"
                name="ledger-filter"
                value={option.value}
                checked={type === option.value}
                onChange={() => changeType(option.value)}
              />
              <span>{option.label}</span>
            </label>
          ))}
        </fieldset>

        <PixelCheckbox
          checked={everyMonth}
          onChange={(checked) => {
            setEveryMonth(checked);
            setShownCount(PAGE_SIZE);
          }}
        >
          Search every month
        </PixelCheckbox>

        {/* role="status": screen readers announce the new count as you type. */}
        <p className={styles.summary} role="status">
          {(narrowed || everyMonth) && entries.length > 0 && entriesSummary(entries)}
        </p>

        <TransactionList
          transactions={hiddenCount > 0 ? entries.slice(0, shownCount) : entries}
          showActions
          showYear={everyMonth}
          emptyMessage={narrowed ? `No entries match${when}.` : `No entries${when} yet.`}
        />

        {hiddenCount > 0 && (
          <button
            type="button"
            className="button button-quiet"
            onClick={() => setShownCount(shownCount + PAGE_SIZE)}
          >
            Show more ({hiddenCount} left)
          </button>
        )}
      </PixelPanel>
    </>
  );
}
