import type { Metadata } from "next";
import { Method } from "@/components/Method";
import { national, walks } from "@/lib/findings";
import results from "../../../data/results.json";

export const metadata: Metadata = { title: "How this works" };

export default function Page() {
  return <Method engine={results.engine} crosscheck={results.crosscheck} walks={walks} national={national} />;
}
