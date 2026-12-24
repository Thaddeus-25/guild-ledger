"use client";

import Link from "next/link";
import BarChart, { type BarRow } from "@/components/BarChart";
import MonthPicker from "@/components/MonthPicker";
import PixelPanel from "@/components/PixelPanel";
import { formatMonth, monthOf, todayISO } from "@/lib/dates";
import { useLedger } from "@/lib/LedgerContext";
import { formatCents } from "@/lib/money";
import { monthSummary, monthTrend, spendingByPouch, trendMaxCents } from "@/lib/report";
import styles from "./report.module.css";

// /report — a summary and charts for the month chosen on the Guild Hall.
export default function ReportPage() {
  const { data, selectedMonth } = useLedger();
  const { categories, transactions } = data;

  const spending = spendingByPouch(categories, transactions, selectedMonth);
  const spendingRows: BarRow[] = spending.map(({ category, spentCents, percent }) => ({
    key: category.id,
    label: category.name,
    icon: category.icon,
    value: spentCents,
    valueText: `${formatCents(spentCents)} · ${percent}%`,
    tone: "gold",
  }));

  const summary = monthSummary(categories, transactions, selectedMonth);
  // "2026-10" text sorts in date order, so >= means "this month or later".
  const monthStillOpen = selectedMonth >= monthOf(todayISO());

  const trend = monthTrend(transactions, selectedMonth);
  // One scale for every month, so the bars can be compared with each other.
  const trendMax = trendMaxCents(trend);

  return (
    <>
      <h1 className="page-title">Guild report</h1>
      <p className="page-subtitle">Where your gold came from and went</p>

      <MonthPicker />

      <PixelPanel title="The month in short">
        {summary.length > 0 ? (
          <>
            <ul className={styles.summary}>
              {summary.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            {monthStillOpen && (
              <p className="field-hint">This month isn&apos;t over yet, so these numbers can still change.</p>
            )}
          </>
        ) : (
          <p>No entries in {formatMonth(selectedMonth)}.</p>
        )}
      </PixelPanel>

      <PixelPanel title="Where the gold went">
        {spendingRows.length > 0 ? (
          <BarChart rows={spendingRows} max={spending[0].spentCents} />
        ) : (
          <p>No expenses in {formatMonth(selectedMonth)}.</p>
        )}
      </PixelPanel>

      <PixelPanel title="The last six months">
        {trendMax === 0 ? (
          <p>No entries in these six months yet.</p>
        ) : (
          <ul className={styles.months}>
            {trend.map((point) => (
              <li key={point.month}>
                <h3 className={styles.month}>{formatMonth(point.month)}</h3>
                <BarChart
                  max={trendMax}
                  rows={[
                    {
                      key: "income",
                      label: "Gold earned",
                      value: point.incomeCents,
                      valueText: formatCents(point.incomeCents),
                      tone: "moss",
                    },
                    {
                      key: "expense",
                      label: "Gold spent",
                      value: point.expenseCents,
                      valueText: formatCents(point.expenseCents),
                      tone: "gold",
                    },
                  ]}
                />
              </li>
            ))}
          </ul>
        )}
      </PixelPanel>

      <Link href="/" className="button button-quiet">
        Back to the Guild Hall
      </Link>
    </>
  );
}
