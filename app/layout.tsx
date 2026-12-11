import type { Metadata } from "next";
import { SiteHeader } from "@/components/layout/SiteHeader";
import "./globals.css";

export const metadata: Metadata = {
  title: "NichePeek: see who you're up against",
  description:
    "NichePeek searches Google, opens each competitor's own website, reads their prices and reviews, and tells you in plain words what to do next. Every fact links to its source.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-card focus:px-4 focus:py-2">
          Skip to content
        </a>
        <SiteHeader />
        <main id="main">{children}</main>
        <footer className="no-print mt-28 border-t border-rule">
          <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-4 px-5 py-8 text-sm text-ink-2">
            <p>NichePeek, by Darshonic</p>
            <p>Facts come from public web pages. Each one links to the page it came from.</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
