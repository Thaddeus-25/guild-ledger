import PixelIcon from "./PixelIcon";
import { BAR_SEGMENTS } from "@/lib/budget";
import type { IconName } from "@/lib/types";
import styles from "./SegmentBar.module.css";

type SegmentBarProps = {
  icon: IconName;
  name: string; // shown above the bar
  filled: number; // how many of the 10 segments are lit
  tone: "good" | "full" | "over"; // moss, gold or amber
  label: string; // what the bar measures, for screen readers
  now: number;
  max: number;
  text: string; // the same thing in words, shown under the bar
  strongText?: boolean; // bold the words (over a limit, quest complete)
};

// A name, a segmented bar like a game's stamina bar, and the same thing
// in words. Used for pouch limits and for Quest progress.
export default function SegmentBar(props: SegmentBarProps) {
  const { icon, name, filled, tone, label, now, max, text, strongText } = props;

  return (
    <>
      <div className={styles.header}>
        <PixelIcon name={icon} />
        <span className={styles.name}>{name}</span>
      </div>
      <div
        className={`${styles.bar} ${styles[tone]}`}
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={Math.min(now, max)}
        aria-valuetext={text}
      >
        {Array.from({ length: BAR_SEGMENTS }, (_, i) => (
          <span
            key={i}
            className={i < filled ? styles.filled : styles.segment}
            style={{ animationDelay: `${i * 60}ms` }}
          />
        ))}
      </div>
      <p className={strongText ? `${styles.text} ${styles.strong}` : styles.text}>{text}</p>
    </>
  );
}
