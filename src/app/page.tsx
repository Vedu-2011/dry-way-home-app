import { WalkStage } from "@/components/WalkStage";
import { answer, exampleStart, prepare } from "@/lib/engine/route";
import { walks } from "@/lib/findings";
import { feet } from "@/lib/format";
import type { Area } from "@/lib/types";
import sample from "../../data/sample-area.json";

/** A real school's map ships inside the page, and the headline number is worked out from it. */
export default function Home() {
  const area = sample as unknown as Area;
  const net = prepare(area);
  const wet = answer(net, exampleStart(net)!.at).usual!.wetLength;
  return <WalkStage area={area} headline={feet(wet)} found={walks && { schools: walks.read - walks.noCorner, ...walks.crosses, dry: walks.dryFound.k }} />;
}
