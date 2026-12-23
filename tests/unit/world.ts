import { buildArea, type FemaFeature, type OsmElement } from "@/lib/engine/build";
import { projector } from "@/lib/engine/geometry";
import { answer, prepare } from "@/lib/engine/route";
import type { Pt, School } from "@/lib/types";

export const SCHOOL: School = { id: "000000000000", name: "Test School", city: "Testville", state: "TX", lat: 30, lon: -95 };
const { toLatLon } = projector(SCHOOL.lat, SCHOOL.lon);

export interface TestWay {
  pts: Pt[];
  tags?: Record<string, string>;
}
export const street = (name: string, ...pts: Pt[]): TestWay => ({ pts, tags: { name } });
/** Anything that is not a street: water, tracks, a building outline. */
export const thing = (tags: Record<string, string>, ...pts: Pt[]): TestWay => ({ pts, tags: { highway: "", ...tags } });
export const rect = (x0: number, y0: number, x1: number, y1: number): Pt[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

const ring = (pts: Pt[]) => [...pts, pts[0]].map((p) => {
  const { lat, lon } = toLatLon(p);
  return [lon, lat] as [number, number];
});
export const fema = (zone: string, high: boolean | null, ...rings: Pt[][]): FemaFeature => ({
  attributes: { FLD_ZONE: zone, SFHA_TF: high === null ? null : high ? "T" : "F" },
  geometry: { rings: rings.map(ring) },
});

/** Everything is written in meters from the school, then goes through the same path real data takes. */
export function world(ways: TestWay[], o: { zones?: Pt[][]; raw?: FemaFeature[]; nodes?: { at: Pt; tags: Record<string, string> }[] } = {}) {
  const ids = new Map<string, number>();
  const idOf = (p: Pt) => {
    const key = p.join();
    if (!ids.has(key)) ids.set(key, ids.size + 1);
    return ids.get(key)!;
  };
  const osm: OsmElement[] = ways.map((w, i) => ({
    type: "way",
    id: i + 1,
    nodes: w.pts.map(idOf),
    geometry: w.pts.map(toLatLon),
    tags: { highway: "residential", ...w.tags },
  }));
  for (const n of o.nodes ?? []) osm.push({ type: "node", id: ids.get(n.at.join()) ?? 1e6 + osm.length, ...toLatLon(n.at), tags: n.tags });
  // Low-risk ground everywhere, high-risk zones on top, unless the case brings its own flood map.
  const features = o.raw ?? [fema("X", false, rect(-3000, -3000, 3000, 3000)), ...(o.zones ?? []).map((z) => fema("AE", true, z))];
  return buildArea({ school: SCHOOL, osm, fema: features, osmDate: null, builtAt: "2026-12-23T00:00:00Z" });
}

export const ask = (area: ReturnType<typeof world>, start: Pt) => answer(prepare(area), start);
