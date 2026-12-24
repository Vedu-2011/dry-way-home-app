/**
 * What the family plan fills in for every ready-made school, by the old rule and by the rule in src/lib/engine/plan.ts.
 *   npx tsx scripts/plan-table.ts [out.json]
 * The old rule is written out here, so the two can be compared at any time.
 */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { answer, exampleStart, meetingSpots, prepare, streetsToAvoid } from "../src/lib/engine/route";
import * as now from "../src/lib/engine/plan";
import { WET, type Area, type Route } from "../src/lib/types";

const feet = (r: Route | null) => (r ? Math.round(r.wetLength * 3.28084) : null);
const rows = readdirSync("public/areas").filter((f) => /^\d+\.json$/.test(f)).map((f) => {
  const area = JSON.parse(readFileSync(`public/areas/${f}`, "utf8")) as Area;
  const net = prepare(area);
  const check = (s: { name: string; at: [number, number] }) => {
    const r = answer(net, s.at);
    return { name: s.name, kind: r.kind, wetFeet: feet(r.usual), crossing: r.kind !== "usual-dry" };
  };
  const start = exampleStart(net)?.at;
  const r = start ? answer(net, start) : null;
  // Every street the drawn way uses that has a part in the zone anywhere on this map.
  const inZone = new Set(area.edges.filter((e) => e[2] === WET).map((e) => area.ways[e[3]].name));
  const used = [...new Set([r?.usual, r?.dry, r?.maybe].flatMap((w) => w?.pieces.map((p) => p.name) ?? []))].filter((n): n is string => !!n && inZone.has(n));

  const seen = new Set<string>();
  const top = meetingSpots(net).filter((s) => !seen.has(s.name) && seen.add(s.name)).slice(0, 12);
  const open = (k: string) => +["library", "community_centre", "townhall"].includes(k);
  const old = top.filter((s) => s.walk !== null && s.kind !== "park").sort((a, b) => open(b.kind) - open(a.kind)).slice(0, 2);
  const oldList = streetsToAvoid(net, r?.usual ?? null).slice(0, 6);

  const t0 = performance.now();
  const places = now.planPlaces(net);
  const ms = Math.round(performance.now() - t0);
  const list = now.planStreets(net, r);
  return {
    id: area.school.id, name: area.school.name, state: area.school.state, ms,
    before: { filled: old.map(check), missing: used.filter((n) => !oldList.includes(n)) },
    after: { filled: now.suggested(places).slice(0, 2).map(check), missing: used.filter((n) => !list.shown.includes(n)), shown: list.shown.length, more: list.more },
    menuCrossing: places.filter((p) => !p.clear).length, menu: places.length,
  };
});
const sum = (k: "before" | "after") => ({
  schools: rows.length,
  withPlace: rows.filter((r) => r[k].filled.length).length,
  placesFilled: rows.reduce((n, r) => n + r[k].filled.length, 0),
  schoolsCrossing: rows.filter((r) => r[k].filled.some((p) => p.crossing)).length,
  placesCrossing: rows.reduce((n, r) => n + r[k].filled.filter((p) => p.crossing).length, 0),
  empty: rows.filter((r) => !r[k].filled.length).length,
  schoolsWithStreetMissing: rows.filter((r) => r[k].missing.length).length,
});
const out = { before: sum("before"), after: sum("after"), rows };
console.log({ before: out.before, after: out.after, slowestMs: Math.max(...rows.map((r) => r.ms)), mostShown: Math.max(...rows.map((r) => r.after.shown)) });
for (const r of rows) if (r.before.filled.some((p) => p.crossing) || r.before.missing.length || r.after.filled.length < 2) console.log(r.id, r.name, "|", r.before.filled.map((p) => `${p.name}${p.crossing ? ` [${p.kind} ${p.wetFeet} ft]` : ""}`).join(" + ") || "empty", "=>", r.after.filled.map((p) => p.name).join(" + ") || "empty", "| missing", r.before.missing.join(", ") || "-", "=>", r.after.missing.length, "| shown", r.after.shown, "more", r.after.more);
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(out, null, 1));
