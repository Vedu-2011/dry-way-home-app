import type { Metadata } from "next";
import { Method } from "@/components/Method";
import { floodCheck, floods, national, walks } from "@/lib/findings";
import { about } from "@/lib/site";
import results from "../../../data/results.json";
import answerKey from "../../../data/answer-key.json";

export const metadata: Metadata = about("/method", { title: "How this works", description: "Where the streets and flood zones come from, how the app looks for a way around, how I checked its answers, and what it gets wrong." });

export default function Page() {
  return <Method answerKey={answerKey} engine={results.engine} crosscheck={results.crosscheck} walks={walks} national={national} floods={floods} near={floodCheck} />;
}
