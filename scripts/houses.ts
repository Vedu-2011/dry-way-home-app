/**
 * Real building outlines around each ready-made school, only for drawing. No answer ever reads them.
 *   npx tsx scripts/houses.ts
 * Asks OpenStreetMap once per place and keeps the answers in .cache/raw. Writes public/houses/<id>.json. Safe to stop and start again.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { projector } from "../src/lib/engine/geometry";
import type { Area, Pt } from "../src/lib/types";

const REACH = 1150; // meters from the school
const SERVERS = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter", "https://maps.mail.ru/osm/tools/overpass/api/interpreter"];
type Way = { geometry?: { lat: number; lon: number }[]; members?: { role: string; geometry?: { lat: number; lon: number }[] }[] };
const read = (p: string) => JSON.parse(readFileSync(p, "utf8"));
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

async function ask(file: string, [s, w, n, e]: number[]): Promise<Way[]> {
  if (existsSync(file)) return read(file);
  for (let turn = 0; turn < 9; turn++) {
    try {
      const box = [s, w, n, e].map((v) => v.toFixed(5)).join(",");
      const res = await fetch(SERVERS[turn % SERVERS.length], {
        method: "POST",
        headers: { "User-Agent": "dry-way-home/0.1 (student project)" },
        body: new URLSearchParams({ data: `[out:json][timeout:90];(way[building](${box});relation[building](${box}););out geom qt;` }),
        signal: AbortSignal.timeout(100_000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const { elements, remark } = JSON.parse(await res.text());
      if (remark) throw new Error(remark);
      writeFileSync(file, JSON.stringify(elements));
      return elements;
    } catch (err) {
      console.log("  again:", (err as Error).message.slice(0, 80));
      await wait(4000 * (1 + (turn % 3)));
    }
  }
  throw new Error("no answer");
}
const box = (lat: number, lon: number) => {
  const [dy, dx] = [REACH / 111_000, REACH / (111_000 * Math.cos((lat * Math.PI) / 180))];
  return [lat - dy, lon - dx, lat + dy, lon + dx];
};
const inside = (r: Pt[]) => {
  let hit = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > 0 !== r[j][1] > 0 && 0 < ((r[j][0] - r[i][0]) * -r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) hit = !hit;
  return hit;
};
const path = (r: Pt[]) => `M${r.slice(0, -1).map(([x, y]) => `${+x.toFixed(1)} ${+(-y).toFixed(1)}`).join("L")}Z`;

mkdirSync("public/houses", { recursive: true });
const areas = readdirSync("public/areas").filter((f) => /^\d/.test(f)).map((f) => (read(`public/areas/${f}`) as Area).school);
const city = new Set((read("data/city.json").schools as { id: string }[]).map((s) => s.id));
const boxes = areas.filter((s) => city.has(s.id)).map((s) => box(s.lat, s.lon));
const all = [0, 1, 2, 3].map((i) => (i < 2 ? Math.min : Math.max)(...boxes.map((b) => b[i])));
const failed: string[] = [];
for (const s of areas) {
  try {
    const ways = city.has(s.id) ? await ask(".cache/raw/city-houses.json", all) : await ask(`.cache/raw/${s.id}-houses.json`, box(s.lat, s.lon));
    const to = projector(s.lat, s.lon).toXY;
    const rings = ways.flatMap((w) => (w.geometry ? [w.geometry] : (w.members ?? []).filter((m) => m.role === "outer" && m.geometry).map((m) => m.geometry!)))
      .map((g) => g.map((p) => to(p.lat, p.lon)))
      .filter((r) => r.length > 3 && Math.max(Math.abs(r[0][0]), Math.abs(r[0][1])) < REACH);
    const school = rings.filter(inside);
    writeFileSync(`public/houses/${s.id}.json`, JSON.stringify({ houses: rings.filter((r) => !school.includes(r)).map(path).join(""), school: school.map(path).join("") }));
    console.log(s.id, rings.length, school.length);
  } catch (e) {
    failed.push(s.id);
    console.log("FAILED", s.id, (e as Error).message);
  }
}
writeFileSync("data/houses.json", `${JSON.stringify(readdirSync("public/houses").map((f) => f.replace(".json", "")), null, 1)}\n`);
if (failed.length) process.exitCode = 1;
