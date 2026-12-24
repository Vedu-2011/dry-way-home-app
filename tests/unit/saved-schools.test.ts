import { readdirSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { planPlaces } from "@/lib/engine/plan";
import { answer, prepare } from "@/lib/engine/route";

it("53. on all 50 saved schools, a place the plan may fill in has a shortest walk that stays out of the zone", () => {
  const files = readdirSync("public/areas").filter((f) => f.endsWith(".json") && f !== "index.json");
  expect(files.length).toBe(50);
  let around = 0;
  for (const f of files) {
    const net = prepare(JSON.parse(readFileSync(`public/areas/${f}`, "utf8")));
    for (const s of planPlaces(net)) {
      const shortestStaysOut = !!answer(net, s.at).usual?.pieces.every((p) => p.cls === 0);
      if (s.clear) expect(shortestStaysOut, `${f} ${s.name}`).toBe(true);
      else if (s.walk !== null) around++;
    }
  }
  expect(around).toBeGreaterThan(0);
}, 120_000);
