import SegmentBar from "./SegmentBar";
import { budgetBarText, filledSegments, type BudgetStatus, type PouchUsage } from "@/lib/budget";
import styles from "./BudgetBar.module.css";

const TONES: Record<BudgetStatus, "good" | "full" | "over"> = {
  under: "good",
  near: "good",
  at: "full",
  over: "over",
};

// How much of a pouch's monthly limit is used.
export default function BudgetBar({ usage }: { usage: PouchUsage }) {
  const { category, spentCents, limitCents, status } = usage;

  return (
    <div className={styles.row}>
      <SegmentBar
        icon={category.icon}
        name={category.name}
        filled={filledSegments(spentCents, limitCents)}
        tone={TONES[status]}
        label={`${category.name} monthly limit`}
        now={spentCents}
        max={limitCents}
        text={budgetBarText(usage)}
        strongText={status === "over"}
      />
    </div>
  );
}
