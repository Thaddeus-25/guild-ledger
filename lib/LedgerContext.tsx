"use client";

// The app's shared memory. LedgerProvider wraps every page (see
// app/layout.tsx), and any component can read or change the ledger
// with useLedger().
//
// It loads your ledger from the guild archives (Supabase) after you log
// in, and saves it there after every change. The rules for WHEN to load
// and save live in appState.ts and saveQueue.ts; this file only carries
// them out.

import { createContext, useContext, useEffect, useReducer, useState } from "react";
import {
  appReducer,
  createInitialAppState,
  type AppState,
  type ImportState,
  type LedgerStatus,
  type SetAside,
} from "./appState";
import { useAuth } from "./AuthContext";
import { monthOf, todayISO } from "./dates";
import type { LedgerAction } from "./ledgerReducer";
import { forgetOldLedger } from "./oldLedger";
import { loadLedger, saveLedger, supabaseLedgerTable, type LedgerTable } from "./remoteStore";
import { nextSave } from "./saveQueue";
import { getSupabase, isSupabaseConfigured } from "./supabaseClient";
import type { SaveFile } from "./types";

interface LedgerContextValue {
  status: LedgerStatus;
  data: SaveFile;
  corruptRaw: string | null;
  dirty: boolean;
  saving: boolean;
  saveProblem: AppState["saveProblem"];
  saveFailures: number;
  clashNotice: boolean;
  setAside: SetAside | null; // unsaved changes that made way for something newer
  importState: ImportState;
  selectedMonth: string; // "2026-10", shared by Guild Hall and Ledger
  setSelectedMonth: (month: string) => void;
  dispatch: (action: LedgerAction) => void;
  startFresh: () => void;
  retry: () => void;
  dismissClash: () => void;
  importOldLedger: (old: SaveFile) => void;
}

const LedgerContext = createContext<LedgerContextValue | null>(null);

// The real database table. Only called inside effects, which run in the
// browser, so no connection is ever made while pages pre-render.
function getTable(): LedgerTable | null {
  const client = getSupabase();
  return client ? supabaseLedgerTable(client) : null;
}

export function LedgerProvider({ children }: { children: React.ReactNode }) {
  const auth = useAuth();
  const [state, dispatchApp] = useReducer(appReducer, undefined, () =>
    createInitialAppState(isSupabaseConfigured()),
  );
  const [selectedMonth, setSelectedMonth] = useState(() => monthOf(todayISO()));
  // Goes up each time the app comes back to the front or back online,
  // so a reload that failed earlier is tried again.
  const [wakeUps, setWakeUps] = useState(0);

  const userId = auth.user?.id ?? null;
  const { status, needsReload, saving, dirty } = state;

  // 1) FOLLOW THE LOGIN. Logging in loads that person's ledger; logging
  //    out forgets it.
  useEffect(() => {
    if (auth.status === "signed-in" && userId) dispatchApp({ type: "loadStarted", userId });
    if (auth.status === "signed-out") dispatchApp({ type: "signedOut" });
  }, [auth.status, userId]);

  // 2) LOAD the newest ledger whenever one is needed: after logging in,
  //    after a clash, and when the app comes back to the front.
  useEffect(() => {
    const table = getTable();
    if (!needsReload || saving || !userId || !table) return;

    // If the person changes before the answer arrives, ignore the answer:
    // it's someone else's ledger.
    let cancelled = false;
    loadLedger(table, userId).then((result) => {
      if (!cancelled) dispatchApp({ type: "loaded", result });
    });
    return () => {
      cancelled = true;
    };
  }, [needsReload, saving, userId, status, wakeUps]);

  // 3) SAVE after a change, one save at a time (see saveQueue.ts).
  useEffect(() => {
    const job = nextSave(state);
    const table = getTable();
    if (!job || !userId || !table) return;

    dispatchApp({ type: "saveStarted" });
    saveLedger(table, userId, job.data, job.version).then((result) => {
      // Report which data was saved, so the reducer can tell whether
      // more changes came in while this save was travelling.
      dispatchApp({ type: "saveFinished", data: job.data, result });
    });
  }, [state, userId]);

  // 4) TRY AGAIN when the signal comes back, and fetch the newest ledger
  //    when the app comes back to the front (it may have changed on
  //    another device meanwhile).
  useEffect(() => {
    function wakeUp() {
      dispatchApp({ type: "retry" });
      dispatchApp({ type: "refreshRequested" });
      setWakeUps((count) => count + 1);
    }
    function handleVisibility() {
      if (document.visibilityState === "visible") wakeUp();
    }
    window.addEventListener("online", wakeUp);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("online", wakeUp);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  // 5) FINISH BRINGING IN THE OLD LEDGER. Its copy in this browser is
  //    removed only once a save that includes it has worked.
  const { importState } = state;
  useEffect(() => {
    if (importState !== "saved") return;
    forgetOldLedger();
    dispatchApp({ type: "importAcknowledged" });
  }, [importState]);

  // 6) ADD REPEATING ENTRIES that have come due. Nothing runs while the
  //    app is closed, so this catches up whenever the newest ledger is on
  //    screen: after loading, and again when the app comes back to the
  //    front (it may have been left open overnight).
  //    `today` is checked once a minute, so an app left open on screen
  //    past midnight notices the new day too.
  const [today, setToday] = useState(() => todayISO());
  useEffect(() => {
    const timer = setInterval(() => setToday(todayISO()), 60_000);
    return () => clearInterval(timer);
  }, []);
  const { recurring } = state.data;
  useEffect(() => {
    // Harmless when nothing is due: the reducer then changes nothing.
    // The date is read fresh here: after a night asleep, the app wakes up
    // before the timer above has had a chance to notice the new day.
    // `today` stays in the list below only so a new day re-runs this.
    if (status === "ready" && !needsReload) {
      dispatchApp({ type: "runRecurring", today: todayISO() });
    }
  }, [status, needsReload, recurring, wakeUps, today]);

  // 7) WARN BEFORE CLOSING while a change isn't saved yet. The browser
  //    shows its own "Leave site?" question.
  const unsaved = dirty || saving;
  useEffect(() => {
    if (!unsaved) return;
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [unsaved]);

  return (
    <LedgerContext.Provider
      value={{
        status,
        data: state.data,
        corruptRaw: state.corruptRaw,
        dirty,
        saving,
        saveProblem: state.saveProblem,
        saveFailures: state.saveFailures,
        clashNotice: state.clashNotice,
        setAside: state.setAside,
        importState,
        selectedMonth,
        setSelectedMonth,
        dispatch: dispatchApp,
        startFresh: () => dispatchApp({ type: "startFresh" }),
        retry: () => {
          dispatchApp({ type: "retry" });
          setWakeUps((count) => count + 1); // also retries a reload that failed
        },
        dismissClash: () => dispatchApp({ type: "dismissClash" }),
        importOldLedger: (old) => dispatchApp({ type: "importOldLedger", old }),
      }}
    >
      {children}
    </LedgerContext.Provider>
  );
}

export function useLedger(): LedgerContextValue {
  const value = useContext(LedgerContext);
  if (!value) {
    throw new Error("useLedger must be used inside LedgerProvider");
  }
  return value;
}
