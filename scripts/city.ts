/**
 * Every public school in one city: how many street corners near it have a walk that crosses a flood zone.
 *   DRYWAY_DATA=<folder> npx tsx scripts/city.ts
 * Asks the federal school list, FEMA and the street servers once per school and keeps the answers in .cache/raw.
 * Writes public/areas/<id>.json for each school, data/city.json and public/city.csv. Safe to stop and start again.
 * Schools that are fully online or closed are left out. DRYWAY_DATA names the folder with the federal list of those.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { buildArea } from "../src/lib/engine/build";
import { cornerMarks, prepare } from "../src/lib/engine/route";
import { schoolName } from "../src/lib/format";
import { citySchools, fetchFlood, fetchStreets } from "../src/lib/sources";
import type { Area, School } from "../src/lib/types";

const [CITY, STATE] = ["Boulder", "CO"];
mkdirSync(".cache/raw", { recursive: true });
const read = (p: string) => JSON.parse(readFileSync(p, "utf8"));
async function kept<T>(file: string, get: () => Promise<T>): Promise<T> {
  if (!existsSync(file)) writeFileSync(file, JSON.stringify(await get()));
  return read(file);
}
type Admin = { NCESSCH: string; SY_STATUS_TEXT: string; VIRTUAL: string };
if (!process.env.DRYWAY_DATA) throw new Error("Set DRYWAY_DATA, or closed and fully online schools would be counted.");
const out = new Set((read(`${process.env.DRYWAY_DATA}/raw/admin.json`).rows as Admin[]).filter((a) => ["Closed", "Inactive", "Future"].includes(a.SY_STATUS_TEXT) || a.VIRTUAL === "Full Virtual").map((a) => a.NCESSCH));
const listed = await kept(`.cache/raw/city-${CITY}.json`, () => citySchools(CITY, STATE));
const schools = listed.filter((s) => !out.has(s.id));
console.log(listed.length, "listed,", schools.length, "kept", listed.filter((s) => out.has(s.id)).map((s) => s.name));

const failed: School[] = [];
const todo = [...schools];
async function work() {
  for (let s = todo.shift(); s; s = todo.shift()) {
    const file = `public/areas/${s.id}.json`;
    if (existsSync(file)) continue;
    const school = s;
    try {
      const streets = await kept(`.cache/raw/${s.id}-streets.json`, () => fetchStreets(school));
      const fema = await kept(`.cache/raw/${s.id}-flood.json`, () => fetchFlood(school));
      writeFileSync(file, JSON.stringify(buildArea({ school, osm: streets.elements, fema, osmDate: streets.date, builtAt: new Date().toISOString() })));
      console.log("built", s.id, s.name);
    } catch (e) {
      failed.push(s);
      console.log("FAILED", s.id, s.name, (e as Error).message);
    }
  }
}
await Promise.all([work(), work()]);

const rows = schools.filter((s) => existsSync(`public/areas/${s.id}.json`)).map((s) => {
  const area = read(`public/areas/${s.id}.json`) as Area;
  const net = prepare(area);
  const marks = cornerMarks(net);
  const count = (k: string) => marks.filter((m) => m.kind === k).length;
  return { id: s.id, name: s.name, inZone: net.flood.at([0, 0]), corners: marks.length, cross: count("cross"), around: count("around"), read: area.builtAt.slice(0, 10) };
});
rows.sort((a, b) => (b.cross + b.around) / (b.corners || 1) - (a.cross + a.around) / (a.corners || 1) || a.name.localeCompare(b.name));
writeFileSync("data/city.json", `${JSON.stringify({ city: CITY, state: STATE, missing: failed.map((s) => s.name), schools: rows }, null, 1)}\n`);
const cell = (v: string | number) => (/[",]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v);
const HEAD = ["School", "Federal school ID", "School point in high-risk zone", "Street corners within a half-mile walk", "Corners whose shortest walk crosses", "Of those with another way that stays out", "Maps read"];
const lines = rows.map((r) => [schoolName(r.name), r.id, ["no", "yes", "on a bridge", "not mapped"][r.inZone], r.corners, r.cross + r.around, r.around, r.read]);
const note = ["Counts corners, not children. Streets outside the zone can still flood. Data: NCES 2024-25, FEMA, © OpenStreetMap contributors (ODbL)"];
writeFileSync("public/city.csv", `\ufeff${[HEAD, ...lines, note].map((l) => l.map(cell).join(",")).join("\n")}\n`);
console.table(rows);
if (failed.length) process.exitCode = 1;
