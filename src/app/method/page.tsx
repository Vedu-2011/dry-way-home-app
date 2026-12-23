import type { Metadata } from "next";
import { Method } from "@/components/Method";
import results from "../../../data/results.json";

export const metadata: Metadata = { title: "How this works" };

export default function Page() {
  return <Method engine={results.engine} crosscheck={results.crosscheck} />;
}
