/** Look at real schools: npx tsx scripts/probe.ts <max per search> "<search>" .... Caches areas in .cache/areas, two at a time. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { answer, cornersNearby, exampleStart, meetingSpots, prepare, streetsToAvoid } from "../src/lib/engine/route";
import { liveArea, searchSchools } from "../src/lib/sources";

const [max, ...qs] = process.argv.slice(2);
mkdirSync(".cache/areas", { recursive: true });
const list = (await Promise.all(qs.map((q) => searchSchools(q)))).flatMap((l) => l.slice(0, Number(max)));
const work = async () => {
  for (let s = list.shift(); s; s = list.shift()) {
    const file = `.cache/areas/${s.id}.json`;
    try {
      const t = Date.now();
      if (!existsSync(file)) writeFileSync(file, JSON.stringify(await liveArea(s)));
      const fetched = Date.now() - t;
      const raw = readFileSync(file);
      const area = JSON.parse(raw.toString());
      const t1 = Date.now();
      const net = prepare(area);
      const ex = exampleStart(net);
      const a = ex && answer(net, ex.at);
      const c = cornersNearby(net);
      console.log(s.id, s.name, s.city, s.state, `| ${Math.round(raw.length / 1024)}KB gz ${Math.round(gzipSync(raw).length / 1024)} fetch ${fetched}ms engine ${Date.now() - t1}ms edges ${area.edges.length}`,
        `| ${ex?.picked} ${a?.kind} ${a?.reason ?? ""} usual ${Math.round(a?.usual?.length ?? 0)} wet ${Math.round(a?.usual?.wetLength ?? 0)} dry ${Math.round(a?.dry?.length ?? 0)} | corners ${c.crossing}/${c.total}`,
        `| school ${net.flood.at([0, 0])} covered ${area.covered === null} spots ${meetingSpots(net).slice(0, 2).map((p) => p.name + " " + Math.round(p.walk ?? -1)).join("; ")} | avoid ${streetsToAvoid(net, a?.usual ?? null).slice(0, 4).join("; ")}`);
    } catch (e) {
      console.log(s.id, s.name, "FAILED", (e as Error).message);
    }
  }
};
await Promise.all([work(), work()]);
