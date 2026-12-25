import type { Metadata } from "next";
import { Below } from "@/components/Below";
import { WalkStage } from "@/components/WalkStage";
import { answer, exampleStart, prepare } from "@/lib/engine/route";
import { national, walks } from "@/lib/findings";
import { feet } from "@/lib/format";
import { SITE, about } from "@/lib/site";
import type { Area } from "@/lib/types";
import crossing from "../../data/crossing-map.json";
import crossings from "../../data/crossings.json";
import sample from "../../data/sample-area.json";
import steps from "../../data/steps-walk.json";

export const metadata: Metadata = about("/", { title: { absolute: "Dry Way Home" }, description: "See if the walk to school crosses a flood zone, look for a way around it, and print a family plan." });

/** A real school's map ships inside the page, and the headline number is worked out from it. */
export default function Home() {
  const area = sample as unknown as Area;
  const net = prepare(area);
  const wet = answer(net, exampleStart(net)!.at).usual!.wetLength;
  return (
    <main>
      <link rel="canonical" href={`${SITE}/`} />
      <meta property="og:url" content={`${SITE}/`} />
      <WalkStage area={area} headline={feet(wet)} />
      {national && walks && (
        <Below
          near={national.zoneNearPct}
          inside={national.inZonePct}
          crosses={walks.crosses}
          none={walks.noneFound}
          schools={walks.read - walks.noCorner}
          steps={{ wet: steps.wetLength, dry: steps.dryLength }}
          city={{ feet: Math.round(crossings.picks[0].meters * 3.28084), stuck: crossing.stuck, open: crossing.open }}
        />
      )}
    </main>
  );
}
