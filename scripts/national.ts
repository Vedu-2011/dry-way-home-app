/**
 * Copy the national count and the real-flood check from _data/dryway into data/national.json and data/floods.json. It refuses until every school has been checked,
 * so a half-finished number can never reach a page.
 *   npx tsx scripts/national.ts
 */
import { readFileSync, writeFileSync } from "node:fs";

const src = `${process.env.HOME}/Hackathons/_data/dryway/out/headline.json`;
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
const { marks, mapped: spots, outsideOver30m: far, outsideOver30mPct: farPct } = f.allSites;
const starts = f.events.map((e: { start: string }) => Number(e.start.slice(0, 4)));
if (f.events.reduce((sum: number, e: { sites: { outsideOver30m: number } }) => sum + e.sites.outsideOver30m, 0) !== far || Math.round((far / spots) * 1000) / 10 !== farPct) throw new Error("The flood numbers don't add up.");
writeFileSync("data/floods.json", JSON.stringify({ floods: f.events.length, from: Math.min(...starts), to: Math.max(...starts), offMap: marks - spots, spots, far, farPct }, null, 1) + "\n");
console.log("data/national.json and data/floods.json written");
