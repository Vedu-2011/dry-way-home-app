/**
 * Write data/results.json, the only source of the numbers on /method.
 *   npx vitest run --reporter=json --outputFile=.cache/vitest.json && npx tsx scripts/results.ts
 * The cross-check asks: does this app put a school's map point in the same class as the separate Python checker in _data/dryway?
 * Both read the same FEMA layer, so it tests the code, not the map.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { answer, cornersNearby, exampleStart, prepare } from "../src/lib/engine/route";
import type { Area, School } from "../src/lib/types";

const read = (p: string) => JSON.parse(readFileSync(p, "utf8"));
const tests = read(".cache/vitest.json");
const engine = tests.testResults.find((f: { name: string }) => f.name.endsWith("route.test.ts")).assertionResults as { status: string }[];
const checked = new Map<string, { inZone: boolean; mapped: boolean }>(
  read(`${process.env.HOME}/Hackathons/_data/dryway/out/schools.sample.json`).map((s: { id: string }) => [s.id, s]),
);

const schools = (read("public/areas/index.json") as School[]).map((s) => {
  const net = prepare(read(`public/areas/${s.id}.json`) as Area);
  const cls = net.flood.at([0, 0]);
  const other = checked.get(s.id);
  const ex = exampleStart(net);
  const a = ex && answer(net, ex.at);
  return {
    id: s.id, name: s.name, state: s.state, schoolClass: cls, corners: cornersNearby(net),
    example: a && { picked: ex!.picked, kind: a.kind, reason: a.reason, usual: a.usual?.length ?? null, wet: a.usual?.wetLength ?? null, dry: a.dry?.length ?? null },
    checker: other ? { inZone: other.inZone, mapped: other.mapped, same: other.mapped ? (cls === 1) === other.inZone && cls !== 3 : cls === 3 } : null,
  };
});
const both = schools.filter((s) => s.checker);
const out = {
  madeAt: new Date().toISOString(),
  engine: { cases: engine.length, passed: engine.filter((t) => t.status === "passed").length },
  crosscheck: { schools: both.length, same: both.filter((s) => s.checker!.same).length },
  schools,
};
writeFileSync("data/results.json", JSON.stringify(out, null, 1));
console.log(out.engine, out.crosscheck, both.filter((s) => !s.checker!.same));
