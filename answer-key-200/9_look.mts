/** Look inside one saved walk: the app's maybe-route piece by piece, and the paths it can snap to. Reads only. Usage: npx tsx answer-key-200/9_look.mts 193,145 */
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { gunzipSync } from "node:zlib";
const here = import.meta.dirname, big = process.env.DRYWAY_200 ?? `${homedir()}/Hackathons/_data/dryway/out/answer-key-200`, lib = `${big}/engine/src/lib`;
const { answer, prepare, snaps } = await import(`${lib}/engine/route.ts`), { projector } = await import(`${lib}/engine/geometry.ts`);
const key = JSON.parse(readFileSync(`${here}/key.json`, "utf8")), CLS = ["0", "1", "2", "3"];
for (const c of process.argv[2].split(",").map(Number)) {
  const k = key.find((x: any) => x.case === c), a = JSON.parse(gunzipSync(readFileSync(`${big}/areas/${c}.json.gz`)).toString()), net = prepare(a);
  const s = projector(k.school_lat, k.school_lon).toXY(k.start_lat, k.start_lon), r = answer(net, s);
  console.log(c, k.name, r.kind, r.reason, "start", s.map(Math.round));
  // size of the connected piece every node belongs to
  const comp = new Map<number, number>(), size: number[] = [];
  a.nodes.forEach((_: any, n: number) => { if (comp.has(n)) return; const id = size.length, st = [n]; comp.set(n, id); let z = 0; while (st.length) { z++; for (const l of net.links[st.pop()!]) if (!comp.has(l.to)) { comp.set(l.to, id); st.push(l.to); } } size.push(z); });
  for (const [who, p, lim] of [["start", s, 150], ["school", [0, 0], 250]] as any) for (const x of snaps(net, p, lim, true).slice(0, 12)) { const [n, , , w] = a.edges[x.edge]; console.log("  ", who, Math.round(x.d), "m", a.ways[w].name, a.ways[w].kind, "piece", comp.get(n), "of", size[comp.get(n)!], "nodes"); }
  for (const p of r.maybe?.pieces ?? []) console.log("   maybe", p.cls, Math.round(p.length * 10) / 10, "m", p.name, p.off ? "off path" : "", p.pts[0].map(Math.round), "->", p.pts.at(-1).map(Math.round));
}
