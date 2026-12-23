import { UNMAPPED, type Area, type Cls, type Edge, type Place, type PlaceKind, type Poly, type Pt, type School, type Way, type WayKind } from "../types";
import { Flood } from "./classify";
import { clipRing, dist, lerp, projector, round1, simplify, simplifyRing } from "./geometry";

export interface OsmElement {
  type: "way" | "node" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  nodes?: number[];
  geometry?: ({ lat: number; lon: number } | null)[];
  tags?: Record<string, string>;
}
export interface FemaFeature {
  attributes: { FLD_ZONE: string | null; SFHA_TF: string | null };
  geometry?: { rings: [number, number][][] };
}

export const HALF = 1600;
const TOLERANCE = 0.75;

const STREETS = new Set([
  "residential", "living_street", "unclassified", "tertiary", "tertiary_link", "secondary", "secondary_link",
  "primary", "primary_link", "road",
]);
const PATHS = new Set(["footway", "path", "pedestrian", "steps", "cycleway", "track", "bridleway", "corridor"]);
const SKIP_SERVICE = new Set(["driveway", "parking_aisle", "drive-through", "emergency_access"]);
const YES = new Set(["yes", "designated", "permissive", "official"]);

/** Can a family walk here, as far as OpenStreetMap says? null = leave it out. */
export function walkKind(tags: Record<string, string>): WayKind | null {
  const h = tags.highway;
  if (!h || tags.area === "yes") return null;
  const foot = tags.foot;
  if (foot === "no" || foot === "private" || foot === "use_sidepath") return null;
  if ((tags.access === "no" || tags.access === "private") && !YES.has(foot)) return null;
  if (tags.ford && tags.ford !== "no") return null;
  if (STREETS.has(h)) return "street";
  if (PATHS.has(h)) return "path";
  if (h === "service") return SKIP_SERVICE.has(tags.service) && !YES.has(foot) ? null : "service";
  if ((h === "trunk" || h === "trunk_link") && (YES.has(foot) || /both|left|right|yes/.test(tags.sidewalk ?? ""))) return "street";
  return null;
}

/** Boardwalks and low-water crossings sit at water level, so they do not count as bridges. */
export function isBridge(tags: Record<string, string>) {
  return !!tags.bridge && !["no", "boardwalk", "low_water_crossing"].includes(tags.bridge);
}

export function placeKind(tags: Record<string, string>): PlaceKind | null {
  const a = tags.amenity;
  if (a === "library" || a === "community_centre" || a === "fire_station" || a === "place_of_worship" || a === "school" || a === "townhall") return a;
  return tags.leisure === "park" ? "park" : null;
}

export function buildArea(input: {
  school: School;
  osm: OsmElement[];
  fema: FemaFeature[];
  osmDate: string | null;
  builtAt: string;
  half?: number;
}): Area {
  const { school, osm, fema } = input;
  const half = input.half ?? HALF;
  const { toXY } = projector(school.lat, school.lon);
  const edge = half + 60;

  const zones: Poly[] = [];
  const mapped: Poly[] = [];
  for (const f of fema) {
    const poly = (f.geometry?.rings ?? [])
      .map((r) => {
        const open = r.length > 1 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1] ? r.slice(0, -1) : r;
        return simplifyRing(clipRing(open.map(([lon, lat]) => toXY(lat, lon)), edge), TOLERANCE).map(round1);
      })
      .filter((r) => r.length >= 3);
    if (!poly.length) continue;
    const zone = (f.attributes.FLD_ZONE ?? "").trim().toUpperCase();
    if (f.attributes.SFHA_TF === "T") {
      zones.push(poly);
      mapped.push(poly);
    } else if (zone && zone !== "D" && zone !== "AREA NOT INCLUDED" && zone !== "OPEN WATER") {
      mapped.push(poly);
    }
  }
  const flood = new Flood(zones, mapped);

  const nodes: Pt[] = [];
  const edges: Edge[] = [];
  const ways: Way[] = [];
  const byOsmId = new Map<number, number>();
  const waterLines: Pt[][] = [];
  const waterAreas: Pt[][] = [];
  const places: Place[] = [];
  const inside = (p: Pt) => Math.abs(p[0]) <= half && Math.abs(p[1]) <= half;
  const addNode = (p: Pt) => nodes.push(round1(p)) - 1;

  for (const el of osm) {
    const tags = el.tags ?? {};
    const kind = placeKind(tags);
    if (kind && tags.name) {
      const c = el.center ?? (el.lat !== undefined ? { lat: el.lat, lon: el.lon! } : middle(el.geometry));
      const at = c && toXY(c.lat, c.lon);
      if (at && inside(at)) places.push({ name: tags.name, kind, at: round1(at) });
    }
    if (el.type !== "way" || !el.geometry) continue;
    if (tags.waterway || tags.natural === "water") {
      const line = el.geometry.filter((g) => g !== null).map((g) => toXY(g.lat, g.lon));
      if (tags.natural === "water") {
        const ring = simplifyRing(clipRing(line.slice(0, -1), edge), 2).map(round1);
        if (ring.length >= 3) waterAreas.push(ring);
      } else if (!tags.tunnel) {
        for (const run of runs(line, inside)) waterLines.push(simplify(run, 2).map(round1));
      }
      continue;
    }
    const walk = walkKind(tags);
    if (!walk || !el.nodes) continue;
    const bridge = isBridge(tags);
    let way = -1;
    for (let i = 1; i < el.geometry.length; i++) {
      const g0 = el.geometry[i - 1];
      const g1 = el.geometry[i];
      if (!g0 || !g1) continue;
      const a = round1(toXY(g0.lat, g0.lon));
      const b = round1(toXY(g1.lat, g1.lon));
      if (!inside(a) || !inside(b)) continue;
      const ids = [el.nodes[i - 1], el.nodes[i]].map((id, k) => {
        let n = byOsmId.get(id);
        if (n === undefined) byOsmId.set(id, (n = addNode(k ? b : a)));
        return n;
      });
      if (ids[0] === ids[1]) continue;
      if (way < 0) way = ways.push({ name: tags.name ?? null, kind: walk }) - 1;
      let from = ids[0];
      const parts = flood.split(a, b, bridge);
      parts.forEach((part, k) => {
        const to = k === parts.length - 1 ? ids[1] : addNode(lerp(a, b, part.t1));
        edges.push([from, to, part.cls as Cls, way]);
        from = to;
      });
    }
  }

  const anyUnmapped = edges.some((e) => e[2] === UNMAPPED) || flood.at([0, 0]) === UNMAPPED;
  return {
    version: 1,
    school,
    half,
    builtAt: input.builtAt,
    osmDate: input.osmDate,
    nodes,
    edges,
    ways,
    zones,
    covered: anyUnmapped ? mapped : null,
    waterLines,
    waterAreas,
    places: dedupe(places),
  };
}

function middle(g: OsmElement["geometry"]) {
  const pts = (g ?? []).filter((p) => p !== null);
  if (!pts.length) return null;
  return { lat: pts.reduce((s, p) => s + p.lat, 0) / pts.length, lon: pts.reduce((s, p) => s + p.lon, 0) / pts.length };
}

function runs(line: Pt[], inside: (p: Pt) => boolean): Pt[][] {
  const out: Pt[][] = [];
  let run: Pt[] = [];
  for (const p of line) {
    if (inside(p)) run.push(p);
    else {
      if (run.length > 1) out.push(run);
      run = [];
    }
  }
  if (run.length > 1) out.push(run);
  return out;
}

function dedupe(places: Place[]) {
  const out: Place[] = [];
  for (const p of places) if (!out.some((q) => q.name === p.name && dist(p.at, q.at) < 200)) out.push(p);
  return out;
}
