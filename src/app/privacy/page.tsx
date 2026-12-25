import type { Metadata } from "next";
import { Privacy } from "@/components/Privacy";
import { about } from "@/lib/site";

export const metadata: Metadata = about("/privacy", { title: "Privacy", description: "What stays on your device, what this app looks up for you and who it asks, and how to erase what it saved." });

export default function Page() {
  return <Privacy />;
}
