/**
 * Write data/results.json, the only source of the numbers on /method.
 *   npx vitest run --reporter=json --outputFile=.cache/vitest.json && npx tsx scripts/results.ts
 * The cross-check asks: does this app put a school's map point in the same class as a separate Python checker?
 * That checker's list is not in this repo. DRYWAY_DATA names the folder of the data project that holds it.
 * Both read the same FEMA layer, so it tests the code, not the map.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { answer, cornersNearby, exampleStart, prepare } from "../src/lib/engine/route";
import { buildArea } from "../src/lib/engine/build";
import { fetchFlood } from "../src/lib/sources";
import type { Area, School } from "../src/lib/types";
import { dataFolder } from "./data-folder";

const read = (p: string) => JSON.parse(readFileSync(p, "utf8"));
const tests = read(".cache/vitest.json");
const engine = tests.testResults.find((f: { name: string }) => f.name.endsWith("route.test.ts")).assertionResults as { status: string }[];

type Checked = School & { inZone: boolean; mapped: boolean };
async function crosscheck() {
  const list = read(`${dataFolder()}/out/schools.sample.json`) as Checked[];
  const rows: { id: string; state: string; here: number; checker: string; same: boolean }[] = [];
  let missing = 0;
  const work = async () => {
    for (let s = list.shift(); s; s = list.shift()) {
      const file = `.cache/fema-${s.id}.json`;
      try {
        if (!existsSync(file)) writeFileSync(file, JSON.stringify(await fetchFlood(s)));
      } catch (e) {
        console.log("no FEMA answer for", s.id, (e as Error).message);
        missing++;
        continue;
      }
      const fema = read(file);
      const here = prepare(buildArea({ school: s, osm: [], fema, osmDate: null, builtAt: "" })).flood.at([0, 0]);
      const checker = !s.mapped ? "unmapped" : s.inZone ? "in" : "out";
      rows.push({ id: s.id, state: s.state, here, checker, same: { unmapped: 3, in: 1, out: 0 }[checker] === here });
    }
  };
  await Promise.all([work(), work()]);
  if (missing) throw new Error(`${missing} schools without a FEMA answer. Run it again; finished ones are kept.`);
  return rows.sort((a, b) => a.id.localeCompare(b.id));
}

const schools = (read("public/areas/index.json") as School[]).map((s) => {
  const net = prepare(read(`public/areas/${s.id}.json`) as Area);
  const cls = net.flood.at([0, 0]);
  const ex = exampleStart(net);
  const a = ex && answer(net, ex.at);
  return {
    id: s.id, name: s.name, state: s.state, schoolClass: cls, corners: cornersNearby(net),
    example: a && { picked: ex!.picked, kind: a.kind, reason: a.reason, usual: a.usual?.length ?? null, wet: a.usual?.wetLength ?? null, dry: a.dry?.length ?? null },
  };
});
const rows = await crosscheck();
const out = {
  madeAt: new Date().toISOString(),
  engine: { cases: engine.length, passed: engine.filter((t) => t.status === "passed").length },
  crosscheck: { schools: rows.length, same: rows.filter((r) => r.same).length, rows },
  schools,
};
writeFileSync("data/results.json", JSON.stringify(out, null, 1));
console.log(out.engine, rows.length, rows.filter((r) => !r.same));
