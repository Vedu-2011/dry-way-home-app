/**
 * Build the area files that ship with the site, two schools at a time, from raw downloads kept in .cache/raw.
 *   npx tsx scripts/build-areas.ts
 * Reads the schools in data/prebuilt.json, writes public/areas/<id>.json, public/areas/index.json and data/sample-area.json.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { buildArea } from "../src/lib/engine/build";
import { answer, exampleStart, prepare } from "../src/lib/engine/route";
import { fetchFlood, fetchStreets, schoolById } from "../src/lib/sources";
import type { Area } from "../src/lib/types";

const { sample, ids } = JSON.parse(readFileSync("data/prebuilt.json", "utf8")) as { sample: string; ids: string[] };
mkdirSync("public/areas", { recursive: true });
mkdirSync(".cache/raw", { recursive: true });
const read = (p: string) => JSON.parse(readFileSync(p, "utf8"));
/** Raw downloads are kept, so a change in the engine never needs a new download. */
async function kept<T>(file: string, get: () => Promise<T>): Promise<T> {
  if (!existsSync(file)) writeFileSync(file, JSON.stringify(await get()));
  return read(file);
}
const todo = [...ids];
const failed: string[] = [];

async function work() {
  for (let id = todo.shift(); id; id = todo.shift()) {
    try {
      const school = await kept(`.cache/raw/${id}-school.json`, () => schoolById(id));
      if (!school) throw new Error("not in the NCES file");
      const [streets, fema] = await Promise.all([
        kept(`.cache/raw/${id}-streets.json`, () => fetchStreets(school)),
        kept(`.cache/raw/${id}-flood.json`, () => fetchFlood(school)),
      ]);
      const input = { school, osm: streets.elements, fema, osmDate: streets.date, builtAt: new Date().toISOString() };
      writeFileSync(`public/areas/${id}.json`, JSON.stringify(buildArea(input)));
      // The first screen gets a smaller square so it is there the moment the page is.
      if (id === sample) writeFileSync("data/sample-area.json", JSON.stringify(buildArea({ ...input, half: 1000 })));
      console.log("built", id, school.name);
    } catch (e) {
      failed.push(id);
      console.log("FAILED", id, (e as Error).message);
    }
  }
}
await Promise.all([work(), work()]);

const index = ids
  .filter((id) => existsSync(`public/areas/${id}.json`))
  .map((id) => {
    const area = JSON.parse(readFileSync(`public/areas/${id}.json`, "utf8")) as Area;
    const net = prepare(area);
    const ex = exampleStart(net);
    const a = ex && answer(net, ex.at);
    console.log(id, area.school.name, area.school.state, "school class", net.flood.at([0, 0]), "|", ex?.picked, a?.kind, a?.reason, Math.round(a?.usual?.length ?? 0), Math.round(a?.usual?.wetLength ?? 0), Math.round(a?.dry?.length ?? 0));
    return area.school;
  });
writeFileSync("public/areas/index.json", JSON.stringify(index));
console.log(index.length, "ready,", failed.length, "failed");
if (failed.length) process.exitCode = 1;
