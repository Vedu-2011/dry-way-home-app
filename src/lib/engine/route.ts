import { BRIDGE, DRY, UNMAPPED, WET, type Answer, type Area, type Cls, type Piece, type Place, type Pt, type Reason, type Route } from "../types";
import { Flood } from "./classify";
import { dist, lerp, projectOnto } from "./geometry";

/** How far a start point may be from a mapped street or path. */
export const START_SNAP = 150;
/** NCES puts the school pin on the building, and campuses are big. */
export const SCHOOL_SNAP = 250;
/** Try other nearby streets too, not only the very closest one. */
const SNAP_EXTRA = 60;
/** When the school's nearest paths lead to less than this share of the map, they are an island. */
const ISLAND = 0.1;
const SNAP_MAX = 8;
/** A start this close to a street is on it, and follows it. Cutting across to another street could hide a zone on the first one. */
const ON_STREET = 5;
/** Crossing open ground to reach the street costs more, so it is never used as a shortcut. */
const OFF_PATH = 3;

/** Street grids have many walks of equal length. Corner counts leave out the ones with a dry walk within this many meters. */
export const TIE = 5;

const MASK_ALL = 0b1111;
const MASK_DRY = 1 << DRY;
const MASK_MAYBE = MASK_DRY | (1 << BRIDGE) | (1 << UNMAPPED);

interface Link {
  to: number;
  len: number;
  cost: number;
  cls: Cls;
  name: string | null;
  off?: boolean;
}

export interface Net {
  area: Area;
  flood: Flood;
  links: Link[][];
  /** Water, freeways and tracks: lines nobody may cut straight across. */
  walls: [Pt, Pt][];
  /** the school's nearest paths join nothing, so streets further out count too */
  island?: boolean;
}

export function prepare(area: Area): Net {
  const links: Link[][] = area.nodes.map(() => []);
  for (const [a, b, cls, way] of area.edges) {
    const len = dist(area.nodes[a], area.nodes[b]);
    const name = area.ways[way].name;
    links[a].push({ to: b, len, cost: len, cls, name });
    links[b].push({ to: a, len, cost: len, cls, name });
  }
  const walls: [Pt, Pt][] = [];
  for (const line of [...area.waterLines, ...area.barriers, ...area.waterAreas.map((r) => [...r, r[0]])])
    for (let i = 1; i < line.length; i++) walls.push([line[i - 1], line[i]]);
  return { area, flood: new Flood(area.zones, area.covered), links, walls };
}

class Heap {
  private items: [number, number][] = [];
  get size() {
    return this.items.length;
  }
  push(cost: number, node: number) {
    const h = this.items;
    let i = h.push([cost, node]) - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (h[p][0] <= h[i][0]) break;
      [h[p], h[i]] = [h[i], h[p]];
      i = p;
    }
  }
  pop(): [number, number] {
    const h = this.items;
    const top = h[0];
    const last = h.pop()!;
    if (h.length) {
      h[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < h.length && h[l][0] < h[m][0]) m = l;
        if (r < h.length && h[r][0] < h[m][0]) m = r;
        if (m === i) break;
        [h[m], h[i]] = [h[i], h[m]];
        i = m;
      }
    }
    return top;
  }
}

/** The street network plus the start, the school and their short links to nearby streets. */
class Overlay {
  pts: Pt[];
  extra = new Map<number, Link[]>();
  constructor(private net: Net) {
    this.pts = net.area.nodes.slice();
  }
  linksOf(n: number): Link[] {
    const base = this.net.links[n];
    const more = this.extra.get(n);
    return base ? (more ? base.concat(more) : base) : (more ?? []);
  }
  add(p: Pt) {
    return this.pts.push(p) - 1;
  }
  join(a: number, b: number, cls: Cls, name: string | null, factor = 1, off?: boolean) {
    const len = dist(this.pts[a], this.pts[b]);
    for (const [from, to] of [[a, b], [b, a]]) {
      const list = this.extra.get(from) ?? [];
      list.push({ to, len, cost: len * factor, cls, name, off });
      this.extra.set(from, list);
    }
  }
}

interface Snap {
  edge: number;
  t: number;
  at: Pt;
  d: number;
}

const side = (a: Pt, b: Pt, p: Pt) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
const cross = (a: Pt, b: Pt, c: Pt, d: Pt) => side(a, b, c) * side(a, b, d) <= 0 && side(c, d, a) * side(c, d, b) <= 0;

/** Nearby streets that a straight line reaches without crossing water, a freeway or tracks. */
export function snaps({ area, walls }: Net, p: Pt, limit: number, wide = false): Snap[] {
  const close = walls.filter(([a, b]) => projectOnto(p, a, b).d <= limit);
  const best = new Map<number, Snap>();
  let nearest = Infinity;
  area.edges.forEach(([a, b, , way], edge) => {
    const hit = projectOnto(p, area.nodes[a], area.nodes[b]);
    if (hit.d > limit) return;
    const had = best.get(way);
    if (had && hit.d >= had.d) return;
    if (close.some(([c, d]) => cross(p, hit.at, c, d))) return;
    if (hit.d < nearest) nearest = hit.d;
    best.set(way, { edge, ...hit });
  });
  return [...best.values()]
    .filter((s) => wide || s.d <= nearest + SNAP_EXTRA)
    .sort((x, y) => x.d - y.d)
    .slice(0, wide ? undefined : SNAP_MAX);
}

function attach(net: Net, overlay: Overlay, ends: { p: Pt; snaps: Snap[] }[]) {
  const onEdge = new Map<number, { t: number; node: number }[]>();
  const ids = ends.map(({ p, snaps }) => {
    const id = overlay.add(p);
    for (const s of snaps) {
      const node = overlay.add(s.at);
      let from = id;
      for (const part of net.flood.split(p, s.at)) {
        const to = part.t1 === 1 ? node : overlay.add(lerp(p, s.at, part.t1));
        overlay.join(from, to, part.cls, null, OFF_PATH, true);
        from = to;
      }
      const list = onEdge.get(s.edge) ?? [];
      list.push({ t: s.t, node });
      onEdge.set(s.edge, list);
    }
    return id;
  });
  for (const [e, list] of onEdge) {
    const [a, b, cls, way] = net.area.edges[e];
    const name = net.area.ways[way].name;
    let from = a;
    for (const { node } of list.sort((x, y) => x.t - y.t)) {
      overlay.join(from, node, cls, name);
      from = node;
    }
    overlay.join(from, b, cls, name);
  }
  return ids;
}

function search(overlay: Overlay, from: number, to: number, mask: number): Route | null {
  const cost = new Map<number, number>([[from, 0]]);
  const prev = new Map<number, { node: number; link: Link }>();
  const done = new Set<number>();
  const heap = new Heap();
  heap.push(0, from);
  while (heap.size) {
    const [c, n] = heap.pop();
    if (done.has(n)) continue;
    done.add(n);
    if (n === to) break;
    for (const link of overlay.linksOf(n)) {
      if (!(mask & (1 << link.cls))) continue;
      const next = c + link.cost;
      if (next < (cost.get(link.to) ?? Infinity)) {
        cost.set(link.to, next);
        prev.set(link.to, { node: n, link });
        heap.push(next, link.to);
      }
    }
  }
  if (!done.has(to)) return null;
  const steps: { a: Pt; b: Pt; link: Link }[] = [];
  for (let n = to; n !== from; ) {
    const { node, link } = prev.get(n)!;
    steps.push({ a: overlay.pts[node], b: overlay.pts[n], link });
    n = node;
  }
  return toRoute(steps.reverse());
}

function toRoute(steps: { a: Pt; b: Pt; link: Link }[]): Route {
  const pieces: Piece[] = [];
  let length = 0;
  let wetLength = 0;
  let cut: Route["cut"] = null;
  for (const { a, b, link } of steps) {
    if (link.len === 0) continue;
    if (link.cls === WET) {
      cut ??= { at: a, along: length };
      wetLength += link.len;
    }
    const last = pieces[pieces.length - 1];
    if (last && last.cls === link.cls && last.name === link.name && last.off === link.off) {
      last.pts.push(b);
      last.length += link.len;
    } else pieces.push({ cls: link.cls, pts: [a, b], length: link.len, name: link.name, off: link.off });
    length += link.len;
  }
  return { pieces, length, wetLength, cut };
}

const unknown = (reason: Reason, usual: Route | null = null, maybe: Route | null = null): Answer => ({ kind: "unknown", reason, usual, dry: null, maybe });

/**
 * The whole decision. Every branch is listed in docs/ARCHITECTURE.md.
 * The nearest path can be an island that joins nothing, like footpaths inside a campus. Then every street in reach is tried.
 */
export function answer(net: Net, start: Pt): Answer {
  const first = solve(net, start, false);
  return first.reason === "not-connected" ? solve(net, start, true) : first;
}

function solve(net: Net, start: Pt, wide: boolean): Answer {
  const { area, flood } = net;
  if (Math.abs(start[0]) > area.half || Math.abs(start[1]) > area.half) return unknown("outside-map");
  let startSnaps = snaps(net, start, START_SNAP, wide);
  if (!wide && startSnaps[0]?.d <= ON_STREET) startSnaps = startSnaps.filter((s) => s.d <= ON_STREET);
  if (!startSnaps.length) return unknown("no-path-near-start");
  const schoolSnaps = snaps(net, [0, 0], SCHOOL_SNAP, wide);
  if (!schoolSnaps.length) return unknown("no-path-near-school");

  const overlay = new Overlay(net);
  const [s, e] = attach(net, overlay, [
    { p: start, snaps: startSnaps },
    { p: [0, 0], snaps: schoolSnaps },
  ]);
  const usual = search(overlay, s, e, MASK_ALL);
  if (!usual) return unknown("not-connected");
  if (usual.pieces.every((p) => p.cls === DRY)) return { kind: "usual-dry", reason: null, usual, dry: usual, maybe: null };

  const dry = search(overlay, s, e, MASK_DRY);
  if (dry) return { kind: "dry-found", reason: null, usual, dry, maybe: null };

  const maybe = search(overlay, s, e, MASK_MAYBE);
  if (maybe) {
    const bridge = maybe.pieces.some((p) => p.cls === BRIDGE);
    const gap = maybe.pieces.some((p) => p.cls === UNMAPPED);
    return unknown(bridge && gap ? "bridge-and-unmapped" : bridge ? "bridge" : "unmapped", usual, maybe);
  }
  const reason: Reason | null = flood.at([0, 0]) === WET ? "school-in-zone" : flood.at(start) === WET ? "start-in-zone" : null;
  return { kind: "none", reason, usual, dry: null, maybe: null };
}

/** Shortest walks from the school to every node, and whether each one touches a zone. */
export function reach(net: Net, mask = MASK_ALL) {
  net.island ??= spread(net, MASK_ALL, false).length.size < net.area.nodes.length * ISLAND;
  return spread(net, mask, net.island);
}

function spread(net: Net, mask: number, wide: boolean) {
  const overlay = new Overlay(net);
  const [root] = attach(net, overlay, [{ p: [0, 0], snaps: snaps(net, [0, 0], SCHOOL_SNAP, wide) }]);
  const cost = new Map<number, number>([[root, 0]]);
  const length = new Map<number, number>([[root, 0]]);
  const wet = new Map<number, boolean>([[root, false]]);
  const done = new Set<number>();
  const heap = new Heap();
  heap.push(0, root);
  while (heap.size) {
    const [c, n] = heap.pop();
    if (done.has(n)) continue;
    done.add(n);
    for (const link of overlay.linksOf(n)) {
      if (!(mask & (1 << link.cls))) continue;
      const next = c + link.cost;
      if (next < (cost.get(link.to) ?? Infinity)) {
        cost.set(link.to, next);
        length.set(link.to, length.get(n)! + link.len);
        wet.set(link.to, wet.get(n)! || link.cls === WET);
        heap.push(next, link.to);
      }
    }
  }
  return { cost, length, wet };
}

const HALF_MILE = 804.672;

/** Corners whose shortest walk to school crosses a zone, not counting ties with a dry walk. */
function crossers(net: Net) {
  const { cost, length, wet } = reach(net);
  const { cost: dryCost, length: dry } = reach(net, MASK_DRY);
  return { length, dry, crosses: (n: number) => !!wet.get(n) && !((dryCost.get(n) ?? Infinity) <= cost.get(n)! + TIE) };
}

/** Places where three or more pieces of mapped street or path meet. */
function corners(net: Net) {
  const { nodes } = net.area;
  const out: number[] = [];
  for (let n = 0; n < nodes.length; n++) if (net.links[n].length >= 3) out.push(n);
  return out;
}

/** What a person would call a street corner: two streets with different names meet. Sidewalks and driveways don't count. */
function streetCorners(net: Net) {
  const names = new Map<number, Set<string>>();
  for (const [a, b, , way] of net.area.edges) {
    const { name, kind } = net.area.ways[way];
    if (name && kind === "street") for (const n of [a, b]) names.set(n, (names.get(n) ?? new Set()).add(name));
  }
  return [...names].filter(([, s]) => s.size > 1).map(([n]) => n);
}

/** Street corners at most a half-mile walk from the school. */
export function walkCorners(net: Net) {
  const { length } = reach(net);
  return streetCorners(net).filter((n) => (length.get(n) ?? Infinity) <= HALF_MILE).sort((a, b) => a - b);
}

export interface Corner {
  at: Pt;
  /** Meters to school. */
  walk: number;
  /** `cross` = the shortest walk crosses a zone. `around` = it does, and another way stays out. `clear` = no crossing found. */
  kind: "clear" | "cross" | "around";
}

/** Every street corner within a half-mile walk, and what its shortest walk to school does. */
export function cornerMarks(net: Net): Corner[] {
  const { length, dry, crosses } = crossers(net);
  return streetCorners(net).flatMap((n): Corner[] => {
    const walk = length.get(n);
    if (walk === undefined || walk > HALF_MILE) return [];
    return [{ at: net.area.nodes[n], walk, kind: !crosses(n) ? "clear" : dry.has(n) ? "around" : "cross" }];
  });
}

/** Of the street corners within a half-mile walk, how many shortest walks cross a zone? */
export function cornersNearby(net: Net) {
  const marks = cornerMarks(net);
  const around = marks.filter((m) => m.kind === "around").length; // of the crossing ones, how many have a way that stays out
  return { total: marks.length, crossing: marks.filter((m) => m.kind !== "clear").length, around };
}

/**
 * A corner to show before the family picks their own. It looks for one whose usual walk crosses a zone,
 * and first for one that also has a way around, so the page must say what it was picked for.
 */
export function exampleStart(net: Net): { at: Pt; picked: "around" | "crossing" | "plain" } | null {
  const { length, dry, crosses } = crossers(net);
  const inRange = corners(net).filter((n) => {
    const d = length.get(n);
    return d !== undefined && d >= 400 && d <= 1200;
  });
  const dryCorners = inRange.filter((n) => net.flood.at(net.area.nodes[n]) === DRY);
  const near = (dryCorners.length ? dryCorners : inRange)
    .sort((a, b) => Math.abs(length.get(a)! - HALF_MILE) - Math.abs(length.get(b)! - HALF_MILE) || a - b);
  if (!near.length) return null;
  const crossing = near.filter(crosses);
  if (!crossing.length) return { at: net.area.nodes[near[0]], picked: "plain" };
  const withWay = crossing.find((n) => (dry.get(n) ?? Infinity) < 2200);
  return { at: net.area.nodes[withWay ?? crossing[0]], picked: withWay === undefined ? "crossing" : "around" };
}

export interface Spot extends Place {
  walk: number | null;
}

/** Public places outside the zone, nearest dry walk from the school first. */
export function meetingSpots(net: Net): Spot[] {
  const { area, flood } = net;
  const { length } = reach(net, MASK_DRY);
  return area.places
    .filter((p) => flood.at(p.at) === DRY && dist(p.at, [0, 0]) > 120)
    .map((p): Spot => {
      let walk: number | null = null;
      for (const s of snaps(net, p.at, START_SNAP)) {
        const [a, b, cls] = area.edges[s.edge];
        if (cls !== DRY || net.flood.split(p.at, s.at).some((x) => x.cls !== DRY)) continue;
        for (const n of [a, b]) {
          const d = length.get(n);
          if (d === undefined) continue;
          const total = d + dist(area.nodes[n], s.at) + s.d;
          if (walk === null || total < walk) walk = total;
        }
      }
      return { ...p, walk };
    })
    .sort((a, b) => (a.walk ?? 1e6 + dist(a.at, [0, 0])) - (b.walk ?? 1e6 + dist(b.at, [0, 0])));
}

/** The places the plan offers. `usual` is what the shortest walk from there to school does: only "usual-dry" stays out of the zone. */
export function planSpots(net: Net, max = 12): (Spot & { usual: Answer["kind"] })[] {
  const seen = new Set<string>();
  return meetingSpots(net)
    .filter((s) => !seen.has(s.name) && seen.add(s.name))
    .slice(0, max)
    .map((s) => ({ ...s, usual: answer(net, s.at).kind }));
}

/** Is any mapped street within a half mile on ground FEMA has not mapped? Then a list of zone streets is not complete. */
export function gapsNearby(net: Net) {
  const { nodes, edges } = net.area;
  return net.flood.at([0, 0]) === UNMAPPED || edges.some(([a, b, cls]) => cls === UNMAPPED && dist(lerp(nodes[a], nodes[b], 0.5), [0, 0]) <= HALF_MILE);
}

/** Named streets with a piece in the zone: the usual walk first, then the rest within a half mile of the school. */
export function streetsToAvoid(net: Net, usual: Route | null): string[] {
  const out: string[] = [];
  for (const p of usual?.pieces ?? []) if ((p.cls === WET || p.cls === BRIDGE) && p.name && !out.includes(p.name)) out.push(p.name);
  const wet = new Map<string, number>();
  for (const [a, b, cls, way] of net.area.edges) {
    const name = net.area.ways[way].name;
    if (!name || (cls !== WET && cls !== BRIDGE)) continue;
    const [p, q] = [net.area.nodes[a], net.area.nodes[b]];
    if (dist(lerp(p, q, 0.5), [0, 0]) <= HALF_MILE) wet.set(name, (wet.get(name) ?? 0) + dist(p, q));
  }
  for (const [name] of [...wet].sort((x, y) => y[1] - x[1])) if (!out.includes(name)) out.push(name);
  return out;
}
