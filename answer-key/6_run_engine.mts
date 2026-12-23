/** Run the app's own data fetch + route engine on the 60 cases. Read-only: uses an exported copy of one app commit in cache/engine.
 *  First try is the answer; an error is saved as an error (a miss). `retry` as argument asks failed ones once more, kept apart. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
const lib = `${import.meta.dirname}/cache/engine/src/lib`;
const { liveArea } = await import(`${lib}/sources.ts`), { answer, prepare } = await import(`${lib}/engine/route.ts`), { projector } = await import(`${lib}/engine/geometry.ts`);
const SAME: Record<string, string> = { "usual-dry": "dry way found", "dry-found": "dry way found", none: "no dry way found on this map", unknown: "can't tell" };
const retry = process.argv.includes("retry"), dir = `${import.meta.dirname}/cache/areas`, key = JSON.parse(readFileSync(`${import.meta.dirname}/key.json`, "utf8"));
mkdirSync(dir, { recursive: true });
const first = (c: number) => `${dir}/${c}.first-error.txt`, area = (c: number) => `${dir}/${c}.json.gz`;
const todo = key.map((k: any) => ({ case: k.case, id: k.id, name: k.name, city: k.city, state: k.state, lat: k.school_lat, lon: k.school_lon }));   // no answers passed on
async function work() {
  for (let k = todo.shift(); k; k = todo.shift()) {
    if (existsSync(area(k.case)) || (existsSync(first(k.case)) && !retry)) continue;
    const { case: c, ...school } = k, t = Date.now();
    try { writeFileSync(area(c), gzipSync(JSON.stringify(await liveArea(school)))); console.log(c, "read", Date.now() - t, "ms"); }
    catch (e) { if (!existsSync(first(c))) writeFileSync(first(c), (e as Error).message); console.log(c, "FAILED", (e as Error).message); }
    await new Promise((r) => setTimeout(r, 500));
  }
}
if (!process.argv.includes("--count")) await Promise.all([work(), work()]);
const rows = key.map((k: any) => {
  const err = existsSync(first(k.case)) ? readFileSync(first(k.case), "utf8") : undefined;
  if (!existsSync(area(k.case))) return { case: k.case, answer: null, firstTryError: err ?? "not run" };
  const a = JSON.parse(gunzipSync(readFileSync(area(k.case))).toString());
  const r = answer(prepare(a), projector(k.school_lat, k.school_lon).toXY(k.start_lat, k.start_lon)), m = (x: any) => (x ? Math.round(x.length) : null);
  return { case: k.case, answer: SAME[r.kind], firstTryError: err, kind: r.kind, reason: r.reason, usual_m: m(r.usual), wet_m: r.usual ? Math.round(r.usual.wetLength) : null, dry_m: m(r.dry), maybe_m: m(r.maybe),
    off_m: r.dry ? Math.round(r.dry.pieces.filter((p: any) => p.off).reduce((n: number, p: any) => n + p.length, 0)) : null, streetsDate: a.osmDate };
});
// engine-answers.json: first try only, an error is a miss (the main score). engine-answers-retry.json: failed ones asked again.
writeFileSync(`${import.meta.dirname}/engine-answers.json`, JSON.stringify(rows.map((r: any) => (r.firstTryError ? { case: r.case, answer: null, firstTryError: r.firstTryError } : r)), null, 1) + "\n");
writeFileSync(`${import.meta.dirname}/engine-answers-retry.json`, JSON.stringify(rows, null, 1) + "\n");
console.log("answered", rows.filter((r: any) => r.answer).length, "first-try errors", rows.filter((r: any) => r.firstTryError).length);
