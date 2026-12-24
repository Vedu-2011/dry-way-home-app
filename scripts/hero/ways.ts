/**
 * The walks a changed piece of Martin Drive would open, as lines for the aerial picture (render.py).
 *   npx tsx scripts/hero/ways.ts <out.json>
 * Same sum as scripts/crossings-map.ts: it stops if the picture would not match the count.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { answer, cornerMarks, prepare } from "../../src/lib/engine/route";
import { DRY, type Area, type Pt } from "../../src/lib/types";

const read = (p: string) => JSON.parse(readFileSync(p, "utf8"));
const pick = read("data/crossings.json").picks[0] as { edges: [string, number][]; schools: { id: string; walks: number }[] };
const id = pick.schools[0].id;
const area = read(`public/areas/${id}.json`) as Area;
const mine = new Set(pick.edges.filter(([s]) => s === id).map(([, e]) => e));
const then = prepare({ ...area, edges: area.edges.map((e, i) => (mine.has(i) ? [e[0], e[1], DRY, e[3]] : e)) });
const ways: Pt[][] = [];
const left: Pt[] = [];
for (const c of cornerMarks(prepare(area)).filter((c) => c.kind === "cross")) {
  const a = answer(then, c.at);
  if (a.dry && a.dry.length <= 1609.344) ways.push(a.dry.pieces.flatMap((p) => p.pts));
  else left.push(c.at);
}
if (ways.length !== pick.schools[0].walks) throw new Error("The picture does not match the count.");
const piece = [...mine].map((e) => area.edges[e].slice(0, 2).map((n) => area.nodes[n]));
writeFileSync(process.argv[2], JSON.stringify({ ways, left, piece }));
console.log(ways.length, "ways,", left.length, "still stuck, piece", JSON.stringify(piece));
