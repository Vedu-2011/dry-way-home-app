import "@fontsource-variable/overpass";
import "@fontsource-variable/hanken-grotesk";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Shell } from "@/components/Shell";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://dry-way-home.vercel.app"),
  title: { default: "Dry Way Home", template: "%s | Dry Way Home" },
  description: "See if the walk to school crosses a flood zone, look for a way around it, and print a family plan.",
  robots: { index: false },
};
export const viewport: Viewport = { themeColor: "#fdf5e4" };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
