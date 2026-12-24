import { memo } from "react";
import PixelIcon from "./PixelIcon";
import { ICON_NAMES, type IconName } from "@/lib/types";
import styles from "./IconPicker.module.css";

type IconPickerProps = {
  name: string; // the radio group's name; must be unique on the page
  value: IconName;
  onChange: (icon: IconName) => void;
};

// A grid of every pixel icon. Each tile is a real radio button, so the
// arrow keys and screen readers work as they do for any list of choices.
function IconPicker({ name, value, onChange }: IconPickerProps) {
  return (
    <fieldset className={styles.icons}>
      <legend className="field-label">Icon</legend>
      {ICON_NAMES.map((iconName) => (
        <label key={iconName} className={styles.iconOption}>
          <input
            type="radio"
            name={name}
            value={iconName}
            checked={value === iconName}
            onChange={() => onChange(iconName)}
            aria-label={iconName}
          />
          <span className={styles.iconTile}>
            <PixelIcon name={iconName} />
          </span>
        </label>
      ))}
    </fieldset>
  );
}

// memo: typing in the form around it doesn't redraw all the icons.
export default memo(IconPicker);
