import type { Metadata } from "next";
import localFont from "next/font/local";
import { Suspense, type ReactNode } from "react";

import { BRAND } from "@/shared/brand";
import { DESCRIPTION, PAGE_TITLE, SHARE_IMAGE, siteBase } from "@/shared/brand-meta";

import "./tokens.css";
import "./globals.css";
import { Providers } from "./providers";
import { Shell } from "./shell";

// Vendored, unmodified IBM Plex (see ./fonts/README.md). tokens.css maps these variables
// onto --font-sans and --font-mono.
const plexSans = localFont({
  src: [
    { path: "./fonts/IBMPlexSans-Regular.woff2", weight: "400", style: "normal" },
    { path: "./fonts/IBMPlexSans-Medium.woff2", weight: "500", style: "normal" },
    { path: "./fonts/IBMPlexSans-SemiBold.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-plex-sans",
  display: "swap",
});
const plexMono = localFont({
  src: [
    { path: "./fonts/IBMPlexMono-Regular.woff2", weight: "400", style: "normal" },
    { path: "./fonts/IBMPlexMono-SemiBold.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-plex-mono",
  display: "swap",
  // Plex Mono is 0.6 em a character, like Menlo and Courier New. next/font's default fallback
  // is Arial scaled to 131 %, a proportional face, so mono text moved on swap.
  adjustFontFallback: false,
  fallback: ["Menlo", "Courier New", "monospace"],
});

export const metadata: Metadata = {
  metadataBase: siteBase(process.env),
  title: PAGE_TITLE,
  description: DESCRIPTION,
  // The icon ladder is public/brand (scripts/build-brand.mjs): a scalable small-size cut, 16 and 32 px
  // PNG for tabs, 180 px for iOS. public/favicon.ico covers the rest.
  icons: {
    icon: [
      { url: "/brand/icon-32.svg", type: "image/svg+xml", sizes: "any" },
      { url: "/brand/icon-32.png", type: "image/png", sizes: "32x32" },
      { url: "/brand/icon-16.png", type: "image/png", sizes: "16x16" },
    ],
    apple: [{ url: "/brand/icon-180.png", type: "image/png", sizes: "180x180" }],
  },
  openGraph: { type: "website", siteName: BRAND, title: PAGE_TITLE, description: DESCRIPTION, images: [SHARE_IMAGE] },
  twitter: { card: "summary_large_image", title: PAGE_TITLE, description: DESCRIPTION, images: [{ url: SHARE_IMAGE.url, alt: SHARE_IMAGE.alt }] },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${plexSans.variable} ${plexMono.variable}`}>
      <body>
        <Providers>
          <Suspense fallback={null}>
            <Shell>{children}</Shell>
          </Suspense>
        </Providers>
      </body>
    </html>
  );
}
