import type { Metadata } from "next";
import { Method } from "@/components/Method";
import { floodCheck, floods, national, walks } from "@/lib/findings";
import results from "../../../data/results.json";
import answerKey from "../../../data/answer-key.json";

export const metadata: Metadata = { title: "How this works" };

export default function Page() {
  return <Method answerKey={answerKey} engine={results.engine} crosscheck={results.crosscheck} walks={walks} national={national} floods={floods} near={floodCheck} />;
}
