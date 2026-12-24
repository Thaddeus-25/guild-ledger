import { describe, expect, it } from "vitest";
import { questProgress, validateQuestMove } from "./quests";
import type { Quest } from "./types";

const cloak: Quest = { id: "q1", name: "New cloak", icon: "cloak", targetCents: 50000, savedCents: 12500 };

describe("questProgress", () => {
  it("shows how much is saved and how much is left", () => {
    expect(questProgress(cloak)).toEqual({
      done: false,
      filled: 2,
      text: "$125.00 of $500.00 saved · $375.00 to go",
    });
  });

  it("only fills the bar when the goal is reached", () => {
    expect(questProgress({ ...cloak, savedCents: 49999 }).filled).toBe(9);
    expect(questProgress({ ...cloak, savedCents: 50000 }).filled).toBe(10);
  });

  it("is complete at or past the goal", () => {
    const over = questProgress({ ...cloak, savedCents: 60000 });
    expect(over.done).toBe(true);
    expect(over.filled).toBe(10);
    expect(over.text).toBe("Quest complete! $600.00 saved");
  });
});

describe("validateQuestMove", () => {
  it("adds gold as a positive number and takes it out as a negative one", () => {
    expect(validateQuestMove(cloak, "20", "in")).toEqual({ ok: true, cents: 2000 });
    expect(validateQuestMove(cloak, "20", "out")).toEqual({ ok: true, cents: -2000 });
  });

  it("refuses to take out more than the quest holds", () => {
    expect(validateQuestMove(cloak, "125.01", "out")).toEqual({
      ok: false,
      error: "This quest only holds $125.00.",
    });
  });

  it("passes on the usual amount problems", () => {
    expect(validateQuestMove(cloak, "", "in")).toEqual({ ok: false, error: "Enter an amount." });
  });

  it("refuses to go past the largest amount", () => {
    expect(validateQuestMove(cloak, "1000000", "in").ok).toBe(false);
  });
});
