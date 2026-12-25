import { DRY, HALF, MOST_PLACES, type Area, type Cls, type Edge, type Place, type PlaceKind, type Poly, type Pt, type School, type Way, type WayKind } from "../types";
import { Flood } from "./classify";
import { clipRing, dist, lerp, PolyIndex, projector, round1, simplify, simplifyRing, spend, within } from "./geometry";

export interface OsmElement {
  type: "way" | "node" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  members?: { geometry?: ({ lat: number; lon: number } | null)[] }[];
  nodes?: number[];
  geometry?: ({ lat: number; lon: number } | null)[];
  tags?: Record<string, string>;
}
export interface FemaFeature {
  attributes: { FLD_ZONE: string | null; SFHA_TF: string | null };
  geometry?: { rings: [number, number][][] };
}

/** A place known only as one point has to be this far from any zone, in meters. */
const POINT_MARGIN = 25;
const TOLERANCE = 0.75;
/** Anyone can edit the street map. An outline with more points than this is not a real library or park, so it is left out. */
const MOST_POINTS = 20_000;

/**
 * Most small steps one map may take. The busiest of 42 real schools, in Boca Raton, takes 27 million.
 * Someone could fill the public street map with shapes that take billions, and nobody else's map would be made meanwhile.
 */
const MOST_STEPS = 100_000_000;
/** Most points in the street data. The busiest of 42 real schools, in New York, has 42,000. */
const MOST_STREETS = 150_000;
/** Most pieces of street in the map. The most seen near a real school is 34,000, in Boston. */
const MOST_PIECES = 60_000;

const STREETS = new Set([
  "residential", "living_street", "unclassified", "tertiary", "tertiary_link", "secondary", "secondary_link",
  "primary", "primary_link", "road",
]);
const PATHS = new Set(["footway", "path", "pedestrian", "steps", "cycleway", "track", "bridleway", "corridor"]);
const SKIP_SERVICE = new Set(["driveway", "parking_aisle", "drive-through", "emergency_access"]);
const YES = new Set(["yes", "designated", "permissive", "official"]);
const CLOSED = new Set(["no", "private", "military", "customers", "permit", "delivery", "residents", "employees"]);
const said = (v: string | undefined) => !!v && v !== "no";

/** Can a family walk here, as far as OpenStreetMap says? null = leave it out. */
export function walkKind(tags: Record<string, string>): WayKind | null {
  const h = tags.highway;
  if (!h || tags.area === "yes") return null;
  const foot = tags.foot;
  if (foot === "no" || foot === "private" || foot === "use_sidepath") return null;
  if (CLOSED.has(tags.access) && !YES.has(foot)) return null;
  if (said(tags.ford) || said(tags.flood_prone)) return null;
  if (tags.motorroad === "yes" && !YES.has(foot)) return null;
  if (STREETS.has(h)) return "street";
  if (PATHS.has(h)) return "path";
  if (h === "service") return SKIP_SERVICE.has(tags.service) && !YES.has(foot) ? null : "service";
  if ((h === "trunk" || h === "trunk_link") && (YES.has(foot) || /both|left|right|yes/.test(tags.sidewalk ?? ""))) return "street";
  return null;
}

/** A ford, or a gate that is not open to the public: the way stops here. */
export function blocksNode(tags: Record<string, string>) {
  if (said(tags.ford)) return true;
  return !!tags.barrier && !YES.has(tags.foot) && (CLOSED.has(tags.access) || CLOSED.has(tags.foot) || tags.locked === "yes");
}

const isBarrier = (tags: Record<string, string>) => !said(tags.tunnel) && (/^(motorway|trunk)(_link)?$/.test(tags.highway ?? "") || !!tags.railway);

/** "HIGHLAND HIGH" and "Highland High School" are the same school. */
const PLAIN = /^(the|of|at|school|schools|elementary|elem|el|es|middle|ms|junior|jr|senior|sr|high|hs|h|s|m|academy|public|campus)$/;
function sameSchool(a: string, b: string) {
  const [x, y] = [a, b].map((n) => new Set(n.toLowerCase().replace(/['’.]/g, "").split(/[^a-z0-9]+/).filter((w) => w && !PLAIN.test(w))));
  const [few, many] = x.size <= y.size ? [x, y] : [y, x];
  return few.size > 0 && [...few].every((w) => many.has(w));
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

interface Input {
  school: School;
  osm: OsmElement[];
  fema: FemaFeature[];
  osmDate: string | null;
  builtAt: string;
  half?: number;
}
export function buildArea(input: Input): Area {
  let points = 0;
  for (const { geometry, members } of input.osm) {
    points += 1 + (geometry?.length ?? 0);
    for (const m of members ?? []) points += 1 + (m.geometry?.length ?? 0);
  }
  if (points > MOST_STREETS) throw tooBig();
  return within(MOST_STEPS, () => build(input));
}
const tooBig = () => new Error("this map is far bigger than a real one");

function build(input: Input): Area {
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
    const flag = (f.attributes.SFHA_TF ?? "").trim().toUpperCase();
    // Some A zones in FEMA's own table have an empty or wrong flag, so the zone letter counts too.
    if (flag === "T" || (/^(A|V)/.test(zone) && zone !== "AREA NOT INCLUDED")) {
      zones.push(poly);
      mapped.push(poly);
    } else if (flag === "F" && zone && zone !== "D" && zone !== "AREA NOT INCLUDED" && zone !== "OPEN WATER") {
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
  const barriers: Pt[][] = [];
  const blocked = new Set(osm.filter((el) => el.type === "node" && blocksNode(el.tags ?? {})).map((el) => el.id));
  const zoneCorners = zones.flat(2);
  const outlinesOf = (el: OsmElement) =>
    (el.type === "relation" ? (el.members ?? []).map((m) => m.geometry) : [el.geometry])
      .map((g) => (g ?? []).filter((p) => p !== null).map((p) => toXY(p.lat, p.lon)))
      .filter((l) => l.length > 1);
  /** Every bit of the outline is outside, and no zone sits inside it. */
  const allDry = (at: Pt, outlines: Pt[][]) => {
    if (flood.at(at) !== DRY) return false;
    spend(2 * zoneCorners.length);
    if (!outlines.length) {
      const around = Array.from({ length: 16 }, (_, i): Pt => [at[0] + POINT_MARGIN * Math.cos((i * Math.PI) / 8), at[1] + POINT_MARGIN * Math.sin((i * Math.PI) / 8)]);
      return around.every((p, i) => flood.split(p, around[(i + 1) % 16]).every((x) => x.cls === DRY)) && !zoneCorners.some((z) => dist(z, at) < POINT_MARGIN);
    }
    if (outlines.some((l) => l.some((p, i) => i > 0 && flood.split(l[i - 1], p).some((x) => x.cls !== DRY)))) return false;
    const shape = new PolyIndex([outlines]);
    return !zoneCorners.some((z) => shape.contains(z));
  };
  /** Nothing is known past the edge of the map, so a place that reaches over it can't count as outside the zone. */
  const fits = (outlines: Pt[][]) => outlines.flat().length <= MOST_POINTS && outlines.every((l) => l.every((p) => Math.max(Math.abs(p[0]), Math.abs(p[1])) <= edge + 5));
  const inside = (p: Pt) => Math.abs(p[0]) <= half && Math.abs(p[1]) <= half;
  const addNode = (p: Pt) => nodes.push(round1(p)) - 1;

  for (const el of osm) {
    const tags = el.tags ?? {};
    const kind = placeKind(tags);
    if (kind && tags.name) {
      const outlines = outlinesOf(el);
      const at = !fits(outlines) ? null : el.lat !== undefined ? toXY(el.lat, el.lon!) : middle(outlines.flat());
      const self = () => kind === "school" && (sameSchool(tags.name, school.name) || new PolyIndex([outlines]).contains([0, 0]));
      if (at && inside(at) && !self() && allDry(at, outlines)) places.push({ name: tags.name, kind, at: round1(at) });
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
    if (!walk && isBarrier(tags)) {
      const line = el.geometry.filter((g) => g !== null).map((g) => toXY(g.lat, g.lon));
      for (const run of runs(line, inside)) barriers.push(simplify(run, 1).map(round1));
    }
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
        // Each piece gets its own end at a ford or a locked gate, so nothing connects through it.
        if (blocked.has(id)) return addNode(k ? b : a);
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
        if (edges.push([from, to, part.cls as Cls, way]) > MOST_PIECES) throw tooBig();
        from = to;
      });
    }
  }

  return {
    version: 2,
    school,
    half,
    builtAt: input.builtAt,
    osmDate: input.osmDate,
    nodes,
    edges,
    ways,
    zones,
    covered: mapped,
    barriers,
    waterLines,
    waterAreas,
    places: nearest(dedupe(places)),
  };
}

/** A made-up crowd of places would make the plan page look for a walk to each one, on the family's own phone. */
function nearest(places: Place[]) {
  if (places.length <= MOST_PLACES) return places;
  return places.sort((a, b) => dist(a.at, [0, 0]) - dist(b.at, [0, 0])).slice(0, MOST_PLACES);
}

function middle(pts: Pt[]): Pt | null {
  if (!pts.length) return null;
  const [x, y] = [0, 1].map((k) => pts.map((p) => p[k]));
  return [(Math.min(...x) + Math.max(...x)) / 2, (Math.min(...y) + Math.max(...y)) / 2];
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
  for (const p of places) {
    spend(2 * out.length);
    if (!out.some((q) => q.name === p.name && dist(p.at, q.at) < 200)) out.push(p);
  }
  return out;
}
