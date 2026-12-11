import type { Metadata } from "next";
import { SiteHeader } from "@/components/layout/SiteHeader";
import "./globals.css";

export const metadata: Metadata = {
  title: "NichePeek: competitor analysis, made clear",
  description:
    "Find your competitors, see what they do, spot the gaps they miss, and know what to do next. Every claim has a source.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen">
        <SiteHeader />
        <main>{children}</main>
        <footer className="no-print mt-24 border-t border-line py-8 text-center text-sm text-muted">
          NichePeek by Darshonic. Every competitor fact links to its source.
        </footer>
      </body>
    </html>
  );
}
