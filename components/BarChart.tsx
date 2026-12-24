import PixelIcon from "./PixelIcon";
import { barWidthPercent } from "@/lib/report";
import type { IconName } from "@/lib/types";
import styles from "./BarChart.module.css";

export type BarRow = {
  key: string;
  label: string;
  icon?: IconName;
  value: number; // decides the bar's length
  valueText: string; // what's written beside it, e.g. "$120.00 · 40%"
  tone: "gold" | "moss";
};

type BarChartProps = {
  rows: BarRow[];
  max: number; // the value that fills the whole width
};

// A chart of sideways bars. It's a plain list: every bar has its label
// and amount written out, so nothing depends on seeing the bar itself
// (the bars are hidden from screen readers, which read the words).
export default function BarChart({ rows, max }: BarChartProps) {
  return (
    <ul className={styles.chart}>
      {rows.map((row) => (
        <li key={row.key} className={styles.row}>
          <span className={styles.label}>
            {row.icon && <PixelIcon name={row.icon} size={24} />}
            {row.label}
          </span>
          <span className={styles.value}>{row.valueText}</span>
          <span className={styles.track} aria-hidden="true">
            <span
              className={`${styles.bar} ${styles[row.tone]}`}
              style={{ width: `${barWidthPercent(row.value, max)}%` }}
            />
          </span>
        </li>
      ))}
    </ul>
  );
}
