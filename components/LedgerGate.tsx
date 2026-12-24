"use client";

// Decides what each page shows: the login form, a loading message, a
// problem panel, or the page itself. Once everything is fine it shows the
// page, with any saving banners above it.

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import LoginForm from "./LoginForm";
import PixelPanel from "./PixelPanel";
import { useAuth } from "@/lib/AuthContext";
import { todayISO } from "@/lib/dates";
import { downloadText } from "@/lib/download";
import { useLedger } from "@/lib/LedgerContext";
import { oldLedgerCounts } from "@/lib/oldLedger";
import { savedByNewerApp } from "@/lib/storage";
import { useOldLedger } from "@/lib/useOldLedger";
import styles from "./LedgerGate.module.css";

export default function LedgerGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const auth = useAuth();
  const ledger = useLedger();
  const oldLedger = useOldLedger();
  // Which failure the save banner was dismissed at. A later failure shows it again.
  const [dismissedAt, setDismissedAt] = useState(0);

  // The password-reset page works without the ledger (see app/reset-password).
  if (pathname === "/reset-password") return <>{children}</>;

  if (auth.status === "no-config") {
    return (
      <PixelPanel title="The guild archives aren't set up yet">
        <p>
          This copy of Guild Ledger isn&apos;t connected to Supabase. See &quot;Setting up
          accounts&quot; in the README.
        </p>
      </PixelPanel>
    );
  }

  if (auth.status === "checking") {
    return <p className={styles.loading}>Opening the guild gate…</p>;
  }

  if (auth.status === "signed-out") return <LoginForm />;

  if (ledger.status === "unreachable") {
    return (
      <PixelPanel title="Can't reach the guild archives">
        <p>Your ledger couldn&apos;t be loaded. Check your signal, then try again.</p>
        <div className={styles.actions}>
          <button type="button" className="button" onClick={ledger.retry}>
            Try again
          </button>
        </div>
      </PixelPanel>
    );
  }

  // Saved by a newer version of the app than this tab is running. It's
  // not damaged, so "Start fresh" is never offered here.
  if (ledger.status === "corrupt" && savedByNewerApp(ledger.corruptRaw)) {
    return (
      <PixelPanel title="Guild Ledger has been updated">
        <p>
          Your ledger was saved by a newer version of the app than this page is showing.
          Reload to get the new version. Your ledger is safe, and you can download a copy
          here if reloading doesn&apos;t help.
        </p>
        <div className={styles.actions}>
          <button type="button" className="button" onClick={() => window.location.reload()}>
            Reload
          </button>
          <button
            type="button"
            className="button button-quiet"
            onClick={() => downloadText("guild-ledger-data.json", ledger.corruptRaw ?? "")}
          >
            Download my data
          </button>
        </div>
      </PixelPanel>
    );
  }

  if (ledger.status === "corrupt") {
    function handleStartFresh() {
      const sure = window.confirm(
        "Start a fresh ledger? Download the damaged data first if you want to keep a copy.",
      );
      if (sure) ledger.startFresh();
    }

    return (
      <PixelPanel title="The ledger pages are smudged">
        <p>
          Your saved data couldn&apos;t be read. Nothing has been changed or deleted.
          You can download it to keep a copy, then start a fresh ledger.
        </p>
        <div className={styles.actions}>
          <button
            type="button"
            className="button"
            onClick={() => downloadText("guild-ledger-damaged-data.txt", ledger.corruptRaw ?? "")}
          >
            Download the damaged data
          </button>
          <button type="button" className="button button-quiet" onClick={handleStartFresh}>
            Start fresh
          </button>
        </div>
      </PixelPanel>
    );
  }

  // Logged in, but the ledger hasn't arrived yet.
  if (ledger.status !== "ready") {
    return <p className={styles.loading}>Opening the ledger…</p>;
  }

  const showSaveBanner = ledger.saveProblem !== null && ledger.saveFailures > dismissedAt;
  const showOldLedgerNotice = pathname !== "/hearth" && oldLedgerCounts(oldLedger);

  return (
    <>
      {showSaveBanner && (
        <div role="alert" className={styles.banner}>
          <p>
            {ledger.saveProblem === "offline"
              ? "Can't reach the guild archives. Your last change isn't saved yet. It will save when your signal returns."
              : "Couldn't save your last change."}
          </p>
          <div className={styles.bannerButtons}>
            <button type="button" className="button" onClick={ledger.retry}>
              Try again
            </button>
            <button
              type="button"
              className="button button-quiet"
              onClick={() => setDismissedAt(ledger.saveFailures)}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {ledger.clashNotice && (
        <div role="status" className={styles.notice}>
          <p>
            {ledger.setAside
              ? "Your ledger changed somewhere else, so we loaded the newest version. Your changes that weren't saved yet were set aside: download them to keep a copy, then add them again."
              : "Your ledger changed on another device. We loaded the newest version, so please add your last change again."}
          </p>
          <div className={styles.bannerButtons}>
            {ledger.setAside && (
              <button
                type="button"
                className="button"
                onClick={() =>
                  downloadText(
                    `guild-ledger-unsaved-changes-${todayISO()}.json`,
                    JSON.stringify(ledger.setAside?.data, null, 2),
                  )
                }
              >
                Download my unsaved changes
              </button>
            )}
            <button type="button" className="button button-quiet" onClick={ledger.dismissClash}>
              Dismiss
            </button>
          </div>
        </div>
      )}

      {showOldLedgerNotice && (
        <p className={styles.notice}>
          <span>
            This device has a ledger from before accounts. Visit <Link href="/hearth">Hearth</Link>{" "}
            to bring it in.
          </span>
        </p>
      )}

      {children}
    </>
  );
}
