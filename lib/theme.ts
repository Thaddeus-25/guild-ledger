// The day or night look. Unlike the ledger, this is saved in the browser
// (localStorage), not in your account: each device keeps its own choice,
// and it's known before you've logged in, so the page never flashes the
// wrong colors.
//
// Night is on when <html> has data-theme="night" (see app/globals.css).

export type Theme = "day" | "night";

export const THEME_KEY = "guild-ledger:theme";

// Sent on window when the theme on the page changes, so the Hearth
// checkbox updates.
const THEME_EVENT = "guild-ledger:theme-changed";

// A tiny script the page runs before anything is drawn (see
// app/layout.tsx). React hasn't started yet at that point, so this has
// to be plain text rather than a function.
export const THEME_SCRIPT = `try{if(localStorage.getItem(${JSON.stringify(THEME_KEY)})==="night")document.documentElement.setAttribute("data-theme","night")}catch(e){}`;

// The theme this device saved.
function storedTheme(): Theme {
  try {
    return localStorage.getItem(THEME_KEY) === "night" ? "night" : "day";
  } catch {
    return "day"; // the browser blocks storage
  }
}

// The theme the page is showing right now.
export function readTheme(): Theme {
  return document.documentElement.getAttribute("data-theme") === "night" ? "night" : "day";
}

// Puts a theme on the page and tells anything watching (the Hearth checkbox).
function showTheme(theme: Theme): void {
  if (theme === "night") document.documentElement.setAttribute("data-theme", "night");
  else document.documentElement.removeAttribute("data-theme");
  window.dispatchEvent(new Event(THEME_EVENT));
}

// Makes the page match what's saved. Used when the page starts and when
// another tab changes the theme.
export function showStoredTheme(): void {
  showTheme(storedTheme());
}

export function saveTheme(theme: Theme): void {
  try {
    if (theme === "night") localStorage.setItem(THEME_KEY, "night");
    else localStorage.removeItem(THEME_KEY);
  } catch {
    // Storage is blocked: the theme still changes, just not for next time.
  }
  showTheme(theme);
}

// For React's useSyncExternalStore: calls `onChange` whenever the theme
// on the page changes.
export function subscribeToTheme(onChange: () => void): () => void {
  window.addEventListener(THEME_EVENT, onChange);
  return () => window.removeEventListener(THEME_EVENT, onChange);
}
