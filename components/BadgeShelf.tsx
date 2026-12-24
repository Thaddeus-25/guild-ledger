import PixelIcon from "./PixelIcon";
import PixelPanel from "./PixelPanel";
import type { Badge } from "@/lib/badges";
import styles from "./BadgeShelf.module.css";

// The Guild badges, with the icons of unearned ones dimmed. Each one
// also says "Earned" or how to earn it in words, so its state never
// depends on colour alone. Hidden when rewards are turned off.
export default function BadgeShelf({ badges }: { badges: Badge[] }) {
  const earnedCount = badges.filter((badge) => badge.earned).length;

  return (
    <PixelPanel title={`Guild badges (${earnedCount} of ${badges.length})`}>
      <ul className={styles.shelf}>
        {badges.map((badge) => (
          <li key={badge.id} className={badge.earned ? styles.earned : styles.locked}>
            <PixelIcon name={badge.icon} size={32} />
            <div>
              <strong>{badge.name}</strong>
              <p className="field-hint">{badge.earned ? "Earned" : `Not yet: ${badge.how}`}</p>
            </div>
          </li>
        ))}
      </ul>
    </PixelPanel>
  );
}
