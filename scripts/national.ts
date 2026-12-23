/**
 * Copy the national count from _data/dryway into data/national.json. It refuses until every school has been checked,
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
console.log("data/national.json written");
