/**
 * The second town, for the three steps: Bel Aire Park Elementary in Napa, a ready-made school whose usual walk crosses
 * the zone and another way doesn't. Writes the building outlines for render.py and the two walks for the page.
 *   npx tsx scripts/hero/steps.ts <osm.json>      then render.py public/areas/062664004012.json <osm.json> … and steps.py
 */
import { readFileSync, writeFileSync } from "node:fs";
import { answer, cornerMarks, prepare } from "../../src/lib/engine/route";
import type { Area, Pt, Route } from "../../src/lib/types";

const ID = "062664004012";
const read = (p: string) => JSON.parse(readFileSync(p, "utf8"));
const area = read(`public/areas/${ID}.json`) as Area;
const net = prepare(area);
const start = cornerMarks(net).map((c) => c.at).sort((a, b) => Math.hypot(a[0] - 418, a[1] - 398) - Math.hypot(b[0] - 418, b[1] - 398))[0];
const a = answer(net, start);
if (a.kind !== "dry-found") throw new Error("This walk has no way around any more.");
const round = ([x, y]: Pt): Pt => [+x.toFixed(1), +y.toFixed(1)];
const pieces = (r: Route) => r.pieces.map((p) => ({ wet: p.cls === 1, pts: p.pts.map(round) }));
writeFileSync("data/steps-walk.json", `${JSON.stringify({ id: ID, start: round(start), usual: pieces(a.usual!), dry: pieces(a.dry!).flatMap((p, i) => (i ? p.pts.slice(1) : p.pts)), wetLength: a.usual!.wetLength, usualLength: a.usual!.length, dryLength: a.dry!.length })}\n`);

const R = 6371008.8, K = Math.PI / 180, { lat, lon } = area.school;
const back = (x: number, y: number) => ({ lon: lon + x / (R * K * Math.cos(lat * K)), lat: lat + y / (R * K) });
const { houses, school } = read(`public/houses/${ID}.json`) as { houses: string; school: string };
const elements = (houses + school).split("M").filter(Boolean).map((r) => {
  const p = r.replace("Z", "").split("L").map((q) => q.split(" ").map(Number));
  const size = Math.abs(p.reduce((s, [x, y], i) => s + x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * y, 0)) / 2;
  return { type: "way", tags: { building: size < 450 ? "house" : "yes" }, geometry: [...p, p[0]].map(([x, y]) => back(x, -y)) };
});
writeFileSync(process.argv[2], JSON.stringify({ elements }));
console.log(area.school.name, start, "wet", a.usual!.wetLength, "usual", a.usual!.length, "dry", a.dry!.length, elements.length, "buildings");
