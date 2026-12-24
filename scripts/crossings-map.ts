/**
 * The picture for the first place on /city: every stuck corner near its main school, and the ways that would open.
 *   npx tsx scripts/crossings-map.ts        (after scripts/crossings.ts)
 * Reads only data/crossings.json and public/areas. Writes public/crossing.webp and data/crossing-map.json (label spots, in %).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import { answer, cornerMarks, prepare } from "../src/lib/engine/route";
import { DRY, type Area, type Pt } from "../src/lib/types";

const read = (p: string) => JSON.parse(readFileSync(p, "utf8"));
const pick = read("data/crossings.json").picks[0] as { edges: [string, number][]; schools: { id: string; walks: number }[] };
const id = pick.schools[0].id;
const area = read(`public/areas/${id}.json`) as Area;
const mine = new Set(pick.edges.filter(([s]) => s === id).map(([, e]) => e));
const now = prepare(area);
const then = prepare({ ...area, edges: area.edges.map((e, i) => (mine.has(i) ? [e[0], e[1], DRY, e[3]] : e)) });
const stuck = cornerMarks(now).filter((c) => c.kind === "cross");
const spot = [...mine].flatMap((e) => area.edges[e].slice(0, 2).map((n) => area.nodes[n]));
const at: Pt = [0, 1].map((k) => spot.reduce((s, p) => s + p[k], 0) / spot.length) as Pt;
const ways: Pt[][] = [];
const left: Pt[] = [];
let through = 0;
for (const c of stuck) {
  const a = answer(then, c.at);
  if (a.dry && a.dry.length <= 1609.344) {
    const line = a.dry.pieces.flatMap((p) => p.pts);
    ways.push(line);
    if (line.some((p) => Math.hypot(p[0] - at[0], p[1] - at[1]) < 6)) through++;
  } else left.push(c.at);
}
console.log(stuck.length, "stuck,", ways.length, "open,", through, "of those go over the piece,", left.length, "still stuck");
if (ways.length !== pick.schools[0].walks || through !== ways.length) throw new Error("The picture does not match the count.");

const all = [...ways.flat(), ...left, [0, 0] as Pt];
const PAD = 70;
const [x0, x1] = [Math.min(...all.map((p) => p[0])) - PAD, Math.max(...all.map((p) => p[0])) + PAD];
const [y0, y1] = [Math.min(...all.map((p) => p[1])) - PAD, Math.max(...all.map((p) => p[1])) + PAD];
const [w, h] = [x1 - x0, y1 - y0];
const d = (pts: Pt[]) => `M${pts.map(([x, y]) => `${x.toFixed(1)} ${(-y).toFixed(1)}`).join("L")}`;
const kind = (k: string) => area.edges.filter((e) => (area.ways[e[3]].kind === "street") === (k === "street")).map((e) => d([area.nodes[e[0]], area.nodes[e[1]]])).join("");
const dot = (p: Pt, color: string) => `<circle cx="${p[0]}" cy="${-p[1]}" r="11" fill="${color}" stroke="#fff" stroke-width="4"/>`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="${Math.round((1200 * h) / w)}" viewBox="${x0} ${-y1} ${w} ${h}">
<rect x="${x0}" y="${-y1}" width="${w}" height="${h}" fill="#e6c181"/>
<path d="${area.zones.map((z) => z.map((r) => `${d(r)}Z`).join("")).join("")}" fill="#1f74ab" fill-rule="nonzero"/>
<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${kind("path")}" stroke="#fbeed4" stroke-width="2.5" stroke-opacity=".6"/><path d="${kind("street")}" stroke="#fbeed4" stroke-width="9"/>
<path d="${ways.map(d).join("")}" stroke="#12302a" stroke-width="7"/></g>
${left.map((p) => dot(p, "#c4260e")).join("")}${ways.map((l) => dot(l[0], "#12302a")).join("")}
<circle cx="${at[0]}" cy="${-at[1]}" r="24" fill="none" stroke="#fff" stroke-width="13"/><circle cx="${at[0]}" cy="${-at[1]}" r="24" fill="none" stroke="#c4260e" stroke-width="7"/>
</svg>`;
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1200, height: Math.round((1200 * h) / w) } });
await p.setContent(`<style>body{margin:0}svg{display:block}</style>${svg}`);
const png = (await p.screenshot({ type: "png" })).toString("base64");
const webp = await p.evaluate(async (data) => {
  const img = new Image();
  img.src = `data:image/png;base64,${data}`;
  await img.decode();
  const c = document.createElement("canvas");
  [c.width, c.height] = [img.width, img.height];
  c.getContext("2d")!.drawImage(img, 0, 0);
  return c.toDataURL("image/webp", 0.82).split(",")[1];
}, png);
await b.close();
writeFileSync("public/crossing.webp", Buffer.from(webp, "base64"));
const pct = ([x, y]: Pt) => [+((100 * (x - x0)) / w).toFixed(2), +((100 * (y1 - y)) / h).toFixed(2)];
writeFileSync("data/crossing-map.json", `${JSON.stringify({ width: 1200, height: Math.round((1200 * h) / w), school: pct([0, 0]), piece: pct(at), stuck: stuck.length, open: ways.length }, null, 1)}\n`);
console.log("picture", Math.round(w), "x", Math.round(h), "m,", Math.round((webp.length * 0.75) / 1000), "kB");
