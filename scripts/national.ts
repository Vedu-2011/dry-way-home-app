/**
 * Copy the national count and the two real-flood checks from my separate data project (not in this repo; DRYWAY_DATA names its folder) into data/national.json, data/floods.json and data/flood-check.json. It refuses until every school has been checked,
 * so a half-finished number can never reach a page.
 *   npx tsx scripts/national.ts
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dataFolder } from "./data-folder";

const src = `${dataFolder()}/out/headline.json`;
const d = JSON.parse(readFileSync(src, "utf8"));
if (d.complete !== true || d.schoolsNotCheckedYet) {
  console.error(`Not finished: ${d.schoolsNotCheckedYet} schools are not checked yet. data/national.json was not changed.`);
  process.exit(1);
}
const { schools, unmapped, mapped, inZone, inZonePct, zoneNear, zoneNearPct } = d.headline;
if (schools !== unmapped + mapped || ![inZonePct, zoneNearPct].every((n) => n > 0 && n < 100)) throw new Error("The numbers don't add up.");
writeFileSync("data/national.json", JSON.stringify({ schools, unmapped, mapped, inZone, inZonePct, zoneNear, zoneNearPct, readTo: d.femaReadTo }, null, 1) + "\n");

const f = JSON.parse(readFileSync(src.replace("headline", "proof"), "utf8"));
if (f.complete !== true) throw new Error("The real-flood check is not finished.");
const { marks, mapped: spots, outside: past, outsidePct: pastPct, outsideOver30m: far, outsideOver30mPct: farPct } = f.allSites;
type Sites = { mapped: number; outside: number; outsideOver30m: number };
const sum = (k: keyof Sites) => f.events.reduce((t: number, e: { sites: Sites }) => t + e.sites[k], 0);
const starts = f.events.map((e: { start: string }) => Number(e.start.slice(0, 4)));
if (sum("mapped") !== spots || sum("outside") !== past || sum("outsideOver30m") !== far || Math.round((past / spots) * 1000) / 10 !== pastPct || Math.round((far / spots) * 1000) / 10 !== farPct) throw new Error("The flood numbers don't add up.");
writeFileSync("data/floods.json", JSON.stringify({ floods: f.events.length, from: Math.min(...starts), to: Math.max(...starts), offMap: marks - spots, spots, outside: past, outsidePct: pastPct, far, farPct }, null, 1) + "\n");

// Schools and walks near surveyed flood water. Every total is added up again from its rows before it is copied.
const near = JSON.parse(readFileSync(src.replace("headline", "flood-check"), "utf8"));
const seen = JSON.parse(readFileSync(src.replace("headline", "flood-walks"), "utf8"));
type Flood = { flood: string; waterWellOutsideNearby: { k: number; n: number } };
type Row = { walk: { called: string; hits: unknown[] } | null };
const share = (k: number, n: number) => Math.round((k / n) * 1000) / 10;
const total = (list: Flood[]) => {
  const [k, n] = (["k", "n"] as const).map((x) => list.reduce((sum, f) => sum + f.waterWellOutsideNearby[x], 0));
  return { k, n, pct: share(k, n) };
};
const judged = (near.floods as Flood[]).filter((f) => f.waterWellOutsideNearby.n);
const cases = total(judged);
const withoutIda = total(judged.filter((f) => f.flood !== "2021 Ida"));
const walked = (called: string) => {
  const rows = (seen.rows as Row[]).filter((r) => r.walk?.called === called);
  return { k: rows.filter((r) => r.walk!.hits.length).length, n: rows.length };
};
const [outside, noWay] = [walked("outside"), walked("none")];
const same = (a: { k: number; n: number }, b: { k: number; n: number }) => a.k === b.k && a.n === b.n;
if (!same(cases, near.all.waterWellOutsideNearby) || !same(withoutIda, near.leaveOneFloodOut["2021 Ida"].waterWellOutsideNearby)) throw new Error("The school cases don't add up.");
if (seen.missing.length || seen.read !== seen.asked || !same(outside, seen.calledOutside) || !same(noWay, seen.noDryWalk)) throw new Error("The walks near floods don't add up.");
const [low, high] = near.all.floodBootstrap95.waterWellOutsideNearby;
writeFileSync("data/flood-check.json", JSON.stringify({
  floods: judged.length, cases: { ...cases, low, high }, withoutIda,
  walks: { engine: seen.engineCommit, picked: seen.read, noCorner: seen.noCorner, cannotTell: seen.unknown, ...outside, pct: share(outside.k, outside.n), low: seen.calledOutside.low, high: seen.calledOutside.high, noWay },
}, null, 1) + "\n");
console.log("data/national.json, data/floods.json and data/flood-check.json written");
