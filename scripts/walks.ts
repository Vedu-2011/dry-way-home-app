/**
 * Real walks near a random, seeded sample of US public schools. The rules are in docs/WALKS-METHOD.md.
 *   npx tsx scripts/walks.ts --final  the last run: publish even if some maps never came, and say how many
 *   npx tsx scripts/walks.ts        safe to stop and start again: finished schools are kept in .cache/walks
 * Reads the NCES school lists (raw/schools.json, raw/admin.json) from the folder named in DRYWAY_DATA; they are not in this repo.
 * Writes data/walks.json: the summary and one row per school.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { answer, prepare, TIE, walkCorners } from "../src/lib/engine/route";
import { liveArea } from "../src/lib/sources";
import { BRIDGE, UNMAPPED, type Area, type School } from "../src/lib/types";
import { dataFolder } from "./data-folder";

const SEED = 20261223;
const N = 300;
const DATA = `${dataFolder()}/raw`;
const STATES = new Set("AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split(" "));
const read = (p: string) => JSON.parse(readFileSync(p, "utf8"));

function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function wilson(k: number, n: number) {
  if (!n) return null;
  const z = 1.959964;
  const p = k / n;
  const d = 1 + (z * z) / n;
  const mid = (p + (z * z) / (2 * n)) / d;
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  const pct = (v: number) => Math.round(v * 1000) / 10;
  return { k, n, pct: pct(p), low: pct(mid - half), high: pct(mid + half) };
}

const median = (v: number[]) => (v.length ? Math.round((v.sort((a, b) => a - b)[Math.floor((v.length - 1) / 2)] + v[Math.floor(v.length / 2)]) / 2) : null);

type Raw = { NCESSCH: string; NAME: string; CITY: string; STATE: string; LAT: number; LON: number };
type Admin = { NCESSCH: string; SY_STATUS_TEXT: string; VIRTUAL: string };
function sample(): { frame: number; list: School[] } {
  const admin = new Map((read(`${DATA}/admin.json`).rows as Admin[]).map((a) => [a.NCESSCH, a]));
  const frame = (read(`${DATA}/schools.json`).rows as Raw[])
    .filter((s) => {
      const a = admin.get(s.NCESSCH);
      return a && STATES.has(s.STATE) && !["Closed", "Inactive", "Future"].includes(a.SY_STATUS_TEXT) && a.VIRTUAL !== "Full Virtual";
    })
    .sort((a, b) => (a.NCESSCH < b.NCESSCH ? -1 : 1));
  const next = random(SEED);
  for (let i = frame.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [frame[i], frame[j]] = [frame[j], frame[i]];
  }
  return { frame: frame.length, list: frame.slice(0, N).map((s) => ({ id: s.NCESSCH, name: s.NAME, city: s.CITY, state: s.STATE, lat: s.LAT, lon: s.LON })) };
}

function walk(area: Area) {
  const net = prepare(area);
  const { id, state } = area.school;
  const corners = walkCorners(net);
  const base = { id, state, schoolClass: net.flood.at([0, 0]), osmDate: area.osmDate, readAt: area.builtAt };
  if (!corners.length) return { ...base, usual: "no-corner" as const };
  const pick = corners[Math.floor(random(createHash("sha256").update(`${SEED}-${id}`).digest().readInt32LE(0))() * corners.length)];
  const all = corners.map((n) => judge(net, area, n).usual);
  const everyCorner = { crosses: all.filter((u) => u === "crosses").length, clear: all.filter((u) => u === "clear").length, cannotTell: all.filter((u) => u === "cannot-tell").length };
  return { ...base, everyCorner, ...judge(net, area, pick) };
}
function judge(net: ReturnType<typeof prepare>, area: Area, corner: number) {
  const a = answer(net, area.nodes[corner]);
  const wet = (a.usual?.wetLength ?? 0) > 0;
  const tie = !!a.dry && !!a.usual && a.dry.length <= a.usual.length + TIE;
  const doubt = !a.usual || a.usual.pieces.some((p) => p.cls === BRIDGE || p.cls === UNMAPPED);
  return {
    usual: wet && !tie ? ("crosses" as const) : doubt && !tie ? ("cannot-tell" as const) : ("clear" as const),
    tie: wet && tie, kind: a.kind, reason: a.reason, meters: { usual: a.usual?.length ?? null, wet: a.usual?.wetLength ?? null, dry: a.dry?.length ?? null },
  };
}

mkdirSync(".cache/walks", { recursive: true });
const { frame, list } = sample();
const todo = [...list];
const failed: { id: string; why: string }[] = [];
const file = (id: string) => `.cache/walks/${id}.json.gz`;
async function work() {
  for (let s = todo.shift(); s; s = todo.shift()) {
    if (existsSync(file(s.id))) continue;
    try {
      writeFileSync(file(s.id), gzipSync(JSON.stringify(await liveArea(s))));
      console.log(list.length - todo.length, "read", s.id, s.state);
    } catch (e) {
      failed.push({ id: s.id, why: (e as Error).message });
      console.log("FAILED", s.id, (e as Error).message);
    }
    await new Promise((done) => setTimeout(done, 1000));
  }
}
if (!process.argv.includes("--count")) await Promise.all([work(), work()]);

const rows = list.filter((s) => existsSync(file(s.id))).map((s) => walk(JSON.parse(gunzipSync(readFileSync(file(s.id))).toString())));
const count = (usual: string) => rows.filter((r) => r.usual === usual);
const cross = count("crosses");
const kinds = (kind: string) => cross.filter((r) => "kind" in r && r.kind === kind).length;
const judged = cross.length + count("clear").length;
const every = rows.flatMap((r) => ("everyCorner" in r ? [r.everyCorner] : []));
const perSchool = every.filter((c) => c.crosses + c.clear).map((c) => c.crosses / (c.crosses + c.clear));
const missing = list.filter((s) => !existsSync(file(s.id))).map((s) => s.id);
const out = {
  complete: !missing.length || process.argv.includes("--final"), seed: SEED, frame, asked: N, read: rows.length, missing,
  readFrom: rows.map((r) => r.readAt).sort()[0], readTo: rows.map((r) => r.readAt).sort().at(-1), states: new Set(rows.map((r) => r.state).filter((s) => s !== "DC")).size, dc: rows.some((r) => r.state === "DC"),
  noCorner: count("no-corner").length, cannotTell: count("cannot-tell").length, ties: rows.filter((r) => "tie" in r && r.tie).length,
  crosses: wilson(cross.length, judged),
  dryFound: wilson(kinds("dry-found"), cross.length), noneFound: kinds("none"), crossCannotTell: kinds("unknown"),
  schoolOutside: wilson(cross.filter((r) => r.schoolClass === 0).length, cross.length),
  extraMeters: median(cross.flatMap((r) => ("meters" in r && r.meters.dry !== null && r.meters.usual !== null ? [r.meters.dry - r.meters.usual] : []))),
  allCorners: { schools: perSchool.length, corners: every.reduce((n, c) => n + c.crosses + c.clear, 0), meanPct: Math.round((1000 * perSchool.reduce((a, b) => a + b, 0)) / perSchool.length) / 10 },
  rows,
};
writeFileSync("data/walks.json", JSON.stringify(out, null, 1) + "\n");
console.log({ ...out, rows: undefined }, failed);
