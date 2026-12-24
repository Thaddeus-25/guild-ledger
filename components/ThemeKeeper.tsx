"use client";

import { useLayoutEffect } from "react";
import { showStoredTheme, THEME_KEY } from "@/lib/theme";

// Keeps <html> showing the saved theme. The script in app/layout.tsx
// already sets it before the first paint; this covers two later cases:
// React resetting <html>'s attributes while developing, and the theme
// being changed in another tab. It draws nothing.
export default function ThemeKeeper() {
  // useLayoutEffect runs before the browser paints, so there's no flash.
  useLayoutEffect(() => {
    showStoredTheme();
    // The browser sends "storage" when ANOTHER tab changes localStorage.
    // key is null when the whole storage was cleared.
    function handleStorage(event: StorageEvent) {
      if (event.key === THEME_KEY || event.key === null) showStoredTheme();
    }
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  return null;
}
