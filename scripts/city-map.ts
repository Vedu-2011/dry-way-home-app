/**
 * One picture of the whole city for /city: streets, buildings and high-risk zones within a mile of each school.
 *   npx tsx scripts/city-map.ts        (after scripts/city.ts and scripts/houses.ts)
 * Reads only files those two made. Writes public/city-map.webp and data/city-map.json (where each school goes on it, in %).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import { projector } from "../src/lib/engine/geometry";
import type { Area, Pt } from "../src/lib/types";

const read = (p: string) => JSON.parse(readFileSync(p, "utf8"));
const areas = (read("data/city.json").schools as { id: string }[]).map((s) => read(`public/areas/${s.id}.json`) as Area);
const mid = (v: number[]) => (Math.min(...v) + Math.max(...v)) / 2;
const { toXY } = projector(mid(areas.map((a) => a.school.lat)), mid(areas.map((a) => a.school.lon)));
const at = areas.map((a) => toXY(a.school.lat, a.school.lon));
const EDGE = 900;
const xs = at.map((p) => p[0]);
const ys = at.map((p) => p[1]);
const [x0, x1, y0, y1] = [Math.min(...xs) - EDGE, Math.max(...xs) + EDGE, Math.min(...ys) - EDGE, Math.max(...ys) + EDGE];
const [w, h] = [x1 - x0, y1 - y0];

const path = (pts: Pt[], [dx, dy]: Pt) => `M${pts.map(([x, y]) => `${(x + dx).toFixed(0)} ${(-y - dy).toFixed(0)}`).join("L")}`;
const zones: string[] = [];
const streets = new Set<string>();
const paths = new Set<string>();
areas.forEach((a, i) => {
  zones.push(...a.zones.map((z) => z.map((r) => `${path(r, at[i])}Z`).join("")));
  for (const [m, n, , way] of a.edges) (a.ways[way].kind === "street" ? streets : paths).add(path([a.nodes[m], a.nodes[n]], at[i]));
});
const houses = (read(".cache/raw/city-houses.json") as { geometry?: { lat: number; lon: number }[] }[])
  .filter((e) => e.geometry)
  .map((e) => `${path(e.geometry!.map((p) => toXY(p.lat, p.lon)), [0, 0])}Z`)
  .join("");
const fill = (color: string, move = "0 0") => zones.map((d) => `<path d="${d}" fill="${color}" fill-rule="evenodd" transform="translate(${move})"/>`).join("");
const WIDE = 1300;
const HIGH = Math.round((WIDE * h) / w);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDE}" height="${HIGH}" viewBox="${x0} ${-y1} ${w} ${h}">
<rect x="${x0}" y="${-y1}" width="${w}" height="${h}" fill="#e6c181"/>
${fill("#f8dfae", "7 10")}${fill("#1f74ab")}
<g fill="none" stroke-linecap="round"><path d="${[...streets].join("")}" stroke="#b98f4e" stroke-width="15" transform="translate(6 8)"/>
<path d="${[...paths].join("")}" stroke="#fbeed4" stroke-width="5" stroke-opacity=".7"/>
<path d="${[...streets].join("")}" stroke="#fbeed4" stroke-width="15"/></g>
<path d="${houses}" fill="#7a4d12" fill-opacity=".45" transform="translate(7 9)"/><path d="${houses}" fill="#fbf3e2"/></svg>`;

const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: WIDE, height: HIGH } });
await p.setContent(`<style>body{margin:0}svg{display:block}</style>${svg}`);
const png = (await p.screenshot({ type: "png" })).toString("base64");
const webp = await p.evaluate(async (data) => {
  const img = new Image();
  img.src = `data:image/png;base64,${data}`;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = img.width;
  c.height = img.height;
  c.getContext("2d")!.drawImage(img, 0, 0);
  return c.toDataURL("image/webp", 0.8).split(",")[1];
}, png);
await b.close();
writeFileSync("public/city-map.webp", Buffer.from(webp, "base64"));
const pct = (n: number) => +(100 * n).toFixed(2);
const spots = Object.fromEntries(areas.map((a, i) => [a.school.id, [pct((at[i][0] - x0) / w), pct((y1 - at[i][1]) / h)]]));
writeFileSync("data/city-map.json", `${JSON.stringify({ width: WIDE, height: HIGH, spots }, null, 1)}\n`);
console.log("map", Math.round(w), "x", Math.round(h), "m,", Math.round((webp.length * 0.75) / 1000), "kB");
