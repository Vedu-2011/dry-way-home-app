/** Run the app's own download and route code on the 200 walks, the same way as ../answer-key/6_run_engine.mts. It reads an untouched copy of commit 48cf0d8.
 *  Usage, from the repo: npx tsx answer-key-200/5_run_app.mts first | again | practice.   `again` asks each failed one once more. `practice` is two schools that are not in the test. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { gunzipSync, gzipSync } from "node:zlib";
const what = process.argv[2], here = import.meta.dirname, big = process.env.DRYWAY_200 ?? `${homedir()}/Hackathons/_data/dryway/out/answer-key-200`, lib = `${big}/engine/src/lib`;
if (!["first", "again", "practice"].includes(what)) throw new Error("first, again or practice");
const { liveArea } = await import(`${lib}/sources.ts`), { answer, prepare } = await import(`${lib}/engine/route.ts`), { projector } = await import(`${lib}/engine/geometry.ts`);
const SAME: Record<string, string> = { "usual-dry": "dry way found", "dry-found": "dry way found", none: "no dry way found on this map", unknown: "can't tell" };
const key = JSON.parse(readFileSync(what === "practice" ? `${here}/../answer-key/key.json` : `${here}/key.json`, "utf8")).slice(0, what === "practice" ? 2 : undefined);
const dir = `${big}/${what === "practice" ? "practice" : "areas"}`, area = (c: number) => `${dir}/${c}.json.gz`, failed = (c: number, pass: string) => `${dir}/${c}.${pass}-error.txt`, done = `${dir}/first-pass-done.txt`;
mkdirSync(dir, { recursive: true });
if (what === "again" && !existsSync(done)) throw new Error("the first pass has not ended");
if (what === "first" && existsSync(done)) throw new Error("the first pass has already ended, it is run once");
const todo = key.map((k: any) => ({ case: k.case, id: k.id, name: k.name, city: k.city, state: k.state, lat: k.school_lat, lon: k.school_lon, start: k.start_lat }));   // no answers passed on
async function work() {
  for (let k = todo.shift(); k; k = todo.shift()) {
    const { case: c, start, ...school } = k, pass = what === "again" ? "again" : "first", t = Date.now();
    if (start == null || existsSync(area(c)) || existsSync(failed(c, pass))) continue;
    try { writeFileSync(area(c), gzipSync(JSON.stringify(await liveArea(school)))); console.log(c, "read", Date.now() - t, "ms"); }
    catch (e) { writeFileSync(failed(c, pass), (e as Error).message); console.log(c, "FAILED", (e as Error).message); }
    await new Promise((r) => setTimeout(r, 500));
  }
}
await Promise.all([work(), work()]);
if (what === "first") writeFileSync(done, new Date().toISOString() + "\n");
const note = (c: number, pass: string) => (existsSync(failed(c, pass)) ? readFileSync(failed(c, pass), "utf8") : undefined);
const rows = key.map((k: any) => {
  const firstTryError = note(k.case, "first"), out = { case: k.case, answer: null, firstTryError, secondTryError: note(k.case, "again") };
  if (k.start_lat == null) return { ...out, noStartPoint: true };
  if (!existsSync(area(k.case))) return out;
  const a = JSON.parse(gunzipSync(readFileSync(area(k.case))).toString()), m = (x: any) => (x ? Math.round(x.length) : null);
  try {
    const r = answer(prepare(a), projector(k.school_lat, k.school_lon).toXY(k.start_lat, k.start_lon));
    return { ...out, answer: SAME[r.kind], kind: r.kind, reason: r.reason, usual_m: m(r.usual), wet_m: r.usual ? Math.round(r.usual.wetLength) : null, dry_m: m(r.dry), maybe_m: m(r.maybe), streetsDate: a.osmDate };
  } catch (e) { return { ...out, routeError: (e as Error).message }; }
});
const save = (f: string, x: any) => writeFileSync(f, JSON.stringify(x, null, 1) + "\n");
if (what === "practice") console.log(rows);
else if (what === "first") save(`${here}/app-first.json`, rows);
else save(`${here}/app-again.json`, rows);
console.log("answered", rows.filter((r: any) => r.answer).length, "of", rows.length, "| first-try errors", rows.filter((r: any) => r.firstTryError).length);
