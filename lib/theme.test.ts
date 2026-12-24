import { describe, expect, it } from "vitest";
import { THEME_KEY, THEME_SCRIPT } from "./theme";

// The script runs in the page before React, so run it here against a
// pretend page and storage to check what it does.
function runScript(stored: string | null, storageBlocked = false) {
  const attributes: Record<string, string> = {};
  const document = { documentElement: { setAttribute: (k: string, v: string) => (attributes[k] = v) } };
  const localStorage = {
    getItem(key: string) {
      if (storageBlocked) throw new Error("blocked");
      return key === THEME_KEY ? stored : null;
    },
  };
  new Function("document", "localStorage", THEME_SCRIPT)(document, localStorage);
  return attributes;
}

describe("THEME_SCRIPT", () => {
  it("turns night on when night was saved", () => {
    expect(runScript("night")).toEqual({ "data-theme": "night" });
  });

  it("leaves the day look alone otherwise", () => {
    expect(runScript(null)).toEqual({});
    expect(runScript("something-else")).toEqual({});
  });

  it("doesn't break the page when storage is blocked", () => {
    expect(runScript("night", true)).toEqual({});
  });
});
