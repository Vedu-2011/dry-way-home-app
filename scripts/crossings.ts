/**
 * Which single street stretches, if they stayed outside the zone, would open a way around for the most corners?
 *   npx tsx scripts/crossings.ts        (after scripts/city.ts)
 * Plan and target: docs/CROSSINGS-METHOD.md. Reads only data/city.json and public/areas. Writes data/crossings.json and public/crossings.csv.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { projector } from "../src/lib/engine/geometry";
import { cornerMarks, prepare, reach, walkCorners } from "../src/lib/engine/route";
import { schoolName } from "../src/lib/format";
import { BRIDGE, DRY, WET, type Area, type Cls, type Pt } from "../src/lib/types";

const MOST = 150; // longest stretch, meters
const WALK = 1609.344; // longest opened way, meters
const PICKS = 5;
const SAME = 1.5; // the same map point read for two schools lands within this many meters

const read = (p: string) => JSON.parse(readFileSync(p, "utf8"));
const city = read("data/city.json") as { schools: { id: string; name: string }[] };
const areas = city.schools.map((s) => read(`public/areas/${s.id}.json`) as Area);
const home = projector(areas[0].school.lat, areas[0].school.lon);
/** A point of one school's map, in meters on one map for the whole city. */
const place = areas.map((a) => {
  const { toLatLon } = projector(a.school.lat, a.school.lon);
  return (p: Pt): Pt => {
    const { lat, lon } = toLatLon(p);
    return home.toXY(lat, lon);
  };
});

/* One list of points for the whole city, so a street seen from two schools is one street. */
const grid = new Map<string, number[]>();
const points: Pt[] = [];
function pointId(p: Pt) {
  const [cx, cy] = [Math.floor(p[0] / SAME), Math.floor(p[1] / SAME)];
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++)
      for (const k of grid.get(`${cx + i},${cy + j}`) ?? []) if (Math.hypot(points[k][0] - p[0], points[k][1] - p[1]) <= SAME) return k;
  const id = points.push(p) - 1;
  const key = `${cx},${cy}`;
  grid.set(key, [...(grid.get(key) ?? []), id]);
  return id;
}

const up: number[] = [];
const root = (i: number): number => (up[i] === i ? i : (up[i] = root(up[i])));
const slot = new Map<string, number>(); // point + street name -> union-find entry
const pieces: { area: number; edge: number; at: number; pair: string; len: number; cls: Cls; name: string | null }[] = [];
areas.forEach((a, area) =>
  a.edges.forEach(([m, n, cls, way], edge) => {
    if (cls !== WET && cls !== BRIDGE) return;
    const name = a.ways[way].name;
    const ends = [m, n].map((k) => pointId(place[area](a.nodes[k])));
    const [s, t] = ends.map((p) => {
      const key = `${p}|${name ?? ""}`;
      if (!slot.has(key)) slot.set(key, up.push(up.length) - 1);
      return slot.get(key)!;
    });
    up[root(s)] = root(t);
    const len = Math.hypot(a.nodes[m][0] - a.nodes[n][0], a.nodes[m][1] - a.nodes[n][1]);
    pieces.push({ area, edge, at: s, pair: ends.sort((x, y) => x - y).join(), len, cls, name });
  }),
);
interface Stretch { name: string | null; length: number; bridgeOnly: boolean; pairs: Map<string, number>; edges: [number, number][] }
const stretches = new Map<number, Stretch>();
for (const p of pieces) {
  const id = root(p.at);
  const s: Stretch = stretches.get(id) ?? { name: p.name, length: 0, bridgeOnly: true, pairs: new Map(), edges: [] };
  s.edges.push([p.area, p.edge]);
  if (!s.pairs.has(p.pair)) { s.pairs.set(p.pair, p.len); s.length += p.len; }
  if (p.cls !== BRIDGE) s.bridgeOnly = false;
  stretches.set(id, s);
}
const short = [...stretches.values()].filter((s) => s.length <= MOST);
console.log(stretches.size, "stretches,", short.length, "of at most", MOST, "m,", short.filter((s) => s.bridgeOnly).length, "bridge only");

const nets = areas.map(prepare);
const start = nets.map((n) => cornerMarks(n));
const stuck = start.map((marks) => marks.flatMap((m, i) => (m.kind === "cross" ? [i] : [])));
const total = stuck.reduce((s, x) => s + x.length, 0);
console.log("stuck walks:", total);

/* How long the shortest way that stays out is, from each corner, with the given edges counted as outside. */
const corner = nets.map((n, area) => {
  const list = walkCorners(n);
  // cornerMarks lists corners in its own order, so match them by place.
  return start[area].map((m) => list.find((k) => n.area.nodes[k][0] === m.at[0] && n.area.nodes[k][1] === m.at[1])!);
});
function opened(area: number, open: Set<number>): Map<number, number> {
  const a = areas[area];
  const net = prepare({ ...a, edges: a.edges.map((e, i) => (open.has(i) ? [e[0], e[1], DRY, e[3]] : e)) });
  net.island = nets[area].island;
  const { length } = reach(net, 1 << DRY);
  const out = new Map<number, number>();
  for (const i of stuck[area]) {
    const d = length.get(corner[area][i]);
    if (d !== undefined && d <= WALK) out.set(i, d);
  }
  return out;
}

/* Quick filter: a stretch can only matter for a school if it touches ground already joined to it. */
const edgesOf = (s: Stretch, area: number) => s.edges.filter(([a]) => a === area).map(([, e]) => e);
const open = areas.map(() => new Set<number>());
type Gain = { stretch: Stretch; walks: number; schools: { area: number; list: Map<number, number> }[] };
const seen = new Map<Stretch, Map<number, { version: number; list: Map<number, number> }>>();
const version = areas.map(() => 0);
/** Gains only change in schools the last pick touched, so the others are remembered. */
function gain(s: Stretch, reached: Map<number, number>[], joined: Set<number>[]): Gain {
  const schools: Gain["schools"] = [];
  for (const area of new Set(s.edges.map(([a]) => a))) {
    const mine = edgesOf(s, area);
    if (!stuck[area].length || !mine.some((e) => areas[area].edges[e].slice(0, 2).some((n) => joined[area].has(n)))) continue;
    const mem = seen.get(s) ?? new Map<number, { version: number; list: Map<number, number> }>();
    seen.set(s, mem);
    let list: Map<number, number>;
    if (mem.get(area)?.version === version[area]) list = mem.get(area)!.list;
    else {
      list = opened(area, new Set([...open[area], ...mine]));
      for (const i of reached[area].keys()) list.delete(i);
      mem.set(area, { version: version[area], list });
    }
    if (list.size) schools.push({ area, list });
  }
  return { stretch: s, walks: schools.reduce((n, x) => n + x.list.size, 0), schools };
}
const joinedNow = () =>
  areas.map((a, area) => {
    const net = prepare({ ...a, edges: a.edges.map((e, i) => (open[area].has(i) ? [e[0], e[1], DRY, e[3]] : e)) });
    net.island = nets[area].island;
    return new Set(reach(net, 1 << DRY).length.keys());
  });

const reached = areas.map(() => new Map<number, number>());
const picks: (Gain & { alone: number })[] = [];
let first: Gain[] = [];
for (let round = 0; round < PICKS; round++) {
  const joined = joinedNow();
  const all = short.map((s) => gain(s, reached, joined)).filter((g) => g.walks);
  all.sort((a, b) => b.walks - a.walks || b.schools.length - a.schools.length || a.stretch.length - b.stretch.length);
  if (!round) first = all;
  const best = all[0];
  if (!best) break;
  picks.push({ ...best, alone: first.find((g) => g.stretch === best.stretch)?.walks ?? 0 });
  for (const [a, e] of best.stretch.edges) open[a].add(e);
  for (const a of new Set(best.stretch.edges.map(([a]) => a))) version[a]++;
  for (const { area, list } of best.schools) for (const [i, d] of list) reached[area].set(i, d);
}

const out = picks.map(({ stretch, walks, schools, alone }) => {
  const ids = [...stretch.pairs.keys()].flatMap((p) => p.split(",").map(Number));
  const mid = home.toLatLon([0, 1].map((k) => (Math.min(...ids.map((i) => points[i][k])) + Math.max(...ids.map((i) => points[i][k]))) / 2) as Pt);
  return {
    name: stretch.name, bridgeOnly: stretch.bridgeOnly, meters: Math.round(stretch.length), lat: +mid.lat.toFixed(6), lon: +mid.lon.toFixed(6), walks, alone,
    schools: schools.map(({ area, list }) => ({ id: city.schools[area].id, name: city.schools[area].name, walks: list.size, longest: Math.round(Math.max(...list.values())) })).sort((a, b) => b.walks - a.walks),
    edges: stretch.edges.map(([a, e]) => [city.schools[a].id, e]),
  };
});
const sum = out.reduce((s, x) => s + x.walks, 0);
const reachedSchools = new Set(out.flatMap((x) => x.schools.map((s) => s.id))).size;
writeFileSync("data/crossings.json", `${JSON.stringify({ stuck: total, stuckSchools: stuck.filter((s) => s.length).length, candidates: short.length, helpful: first.length, opened: sum, schools: reachedSchools, picks: out }, null, 1)}\n`);
const cell = (v: string | number) => (/[",]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v);
const lines = [
  ["Order", "Street", "Feet in the high-risk zone", "Latitude", "Longitude", "Corners that would get another way that stays out", "Near these schools"],
  ...out.map((x, i) => [i + 1, x.name ?? "unnamed path", Math.round(x.meters * 3.28084), x.lat, x.lon, x.walks, x.schools.map((s) => `${schoolName(s.name)} (${s.walks})`).join("; ")]),
  ["A list of places to go and look at. It does not say what to build. A corner near two schools counts twice. Each count adds to the ones above it. An opened way can still flood. Data: NCES 2024-25, FEMA, © OpenStreetMap contributors (ODbL)"],
];
writeFileSync("public/crossings.csv", `\ufeff${lines.map((l) => l.map(cell).join(",")).join("\n")}\n`);
console.table(out.map(({ edges: _, schools, ...x }) => ({ ...x, schools: schools.map((s) => `${s.name.slice(0, 14)} ${s.walks}`).join("; ") })));
console.log(`top five open ${sum} of ${total} (${((100 * sum) / total).toFixed(1)}%) near ${reachedSchools} schools. Stretches that open any alone: ${first.length}`);
console.table(first.slice(0, 15).map((g) => ({ name: g.stretch.name, m: Math.round(g.stretch.length), bridge: g.stretch.bridgeOnly, walks: g.walks, schools: g.schools.length })));
