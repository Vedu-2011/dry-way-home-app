/**
 * Times the route math on the ready-made schools. No internet: the maps are read from public/areas first.
 *   npx tsx docs/speed.mts docs/speed.json
 * One process, one school at a time. 5 warm-up rounds that don't count, then 50 rounds that do.
 * Timed: prepare() + answer(), from the example start the app picks. Not timed: downloading or reading the map file, picking the start, drawing.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { cpus, loadavg, totalmem } from "node:os";
import { answer, exampleStart, prepare } from "../src/lib/engine/route";
import type { Area } from "../src/lib/types";

const WARM = 5, ROUNDS = 50;
const root = `${import.meta.dirname}/..`;
const ids: string[] = JSON.parse(readFileSync(`${root}/data/prebuilt.json`, "utf8")).ids;
const schools = ids.map((id) => {
  const area = JSON.parse(readFileSync(`${root}/public/areas/${id}.json`, "utf8")) as Area;
  const start = exampleStart(prepare(area));
  if (!start) throw new Error(`${id} has no example start`);
  return { id, name: area.school.name, area, at: start.at, pieces: area.edges.length, kinds: new Set<string>(), prep: [] as number[], total: [] as number[] };
});

const load = () => loadavg().map((n) => +n.toFixed(1));
const before = load(), began = new Date();
for (let round = -WARM; round < ROUNDS; round++)
  for (const s of schools) {
    const t0 = performance.now();
    const net = prepare(s.area);
    const t1 = performance.now();
    const a = answer(net, s.at);
    const t2 = performance.now();
    s.kinds.add(a.kind); // the answer is used, so the work can't be skipped
    if (round >= 0) (s.prep.push(t1 - t0), s.total.push(t2 - t0));
  }

const sort = (x: number[]) => [...x].sort((a, b) => a - b);
const median = (x: number[]) => { const s = sort(x), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const ms = (n: number) => +n.toFixed(1);
/** 95th percentile by nearest rank */
const stats = (x: number[]) => ({ runs: x.length, median: ms(median(x)), p95: ms(sort(x)[Math.ceil(x.length * 0.95) - 1]), slowest: ms(Math.max(...x)) });
const pieces = schools.map((s) => s.pieces);
const out = {
  began: began.toISOString(),
  tookSeconds: Math.round((Date.now() - began.getTime()) / 1000),
  computer: { chip: cpus()[0].model, cores: cpus().length, memoryGB: Math.round(totalmem() / 2 ** 30), node: process.version },
  load1_5_15: { before, after: load() },
  warmUpRounds: WARM,
  rounds: ROUNDS,
  schools: schools.length,
  streetPieces: { fewest: Math.min(...pieces), median: median(pieces), most: Math.max(...pieces) },
  ms: { prepareAndAnswer: stats(schools.flatMap((s) => s.total)), prepareOnly: stats(schools.flatMap((s) => s.prep)) },
  perSchool: schools.map((s) => ({ id: s.id, name: s.name, streetPieces: s.pieces, answer: [...s.kinds].join(), ...stats(s.total) })),
};
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(out, null, 1) + "\n");
console.log({ ...out, perSchool: undefined });
console.table(out.perSchool);
