import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next, Pixelify_Sans } from "next/font/google";
import LedgerGate from "@/components/LedgerGate";
import NavBar from "@/components/NavBar";
import ThemeKeeper from "@/components/ThemeKeeper";
import { AuthProvider } from "@/lib/AuthContext";
import { LedgerProvider } from "@/lib/LedgerContext";
import { THEME_SCRIPT } from "@/lib/theme";
import "./globals.css";

// Pixel font for headings and tabs.
const pixelFont = Pixelify_Sans({
  variable: "--font-pixel",
  subsets: ["latin"],
});

// Very readable font for body text and every amount of money.
const bodyFont = Atkinson_Hyperlegible_Next({
  variable: "--font-body",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Guild Ledger",
  description: "A cozy budgeting ledger for adventurers.",
};

// Colors the phone's status bar to match the night-blue background.
// viewportFit "cover" lets the bottom sheets measure the iPhone home bar
// (env(safe-area-inset-bottom)) so nothing hides underneath it.
export const viewport: Viewport = {
  themeColor: "#1f2a44",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: the script below may add data-theme to
    // <html> before React starts, which React would otherwise report as
    // a mismatch. It only covers this one element's own attributes.
    <html lang="en" className={`${pixelFont.variable} ${bodyFont.variable}`} suppressHydrationWarning>
      <head>
        {/* Applies a saved night theme before anything is drawn (see lib/theme.ts). */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <ThemeKeeper />
        {/* AuthProvider comes first: the ledger needs to know who's logged in. */}
        <AuthProvider>
          <LedgerProvider>
            <NavBar />
            <main className="page">
              <LedgerGate>{children}</LedgerGate>
            </main>
          </LedgerProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
