import type { Poly, Pt, Ring } from "../types";

const R = 6371008.8;
const RAD = Math.PI / 180;

/** Steps left for the map being built. Everything else, like the phone looking for a walk, has no limit. */
let steps = Infinity;
/** Count n small steps of about the same cost. */
export function spend(n: number) {
  if ((steps -= n) < 0) throw new Error("this map needs far more work than a real one");
}
/** Run something that has to stop by itself when it takes too many steps. It must not wait for anything. */
export function within<T>(most: number, run: () => T): T {
  const before = steps;
  steps = most;
  try {
    return run();
  } finally {
    steps = before;
  }
}

/** Flat projection centred on the school. */
export function projector(lat0: number, lon0: number) {
  const kx = R * RAD * Math.cos(lat0 * RAD);
  const ky = R * RAD;
  return {
    toXY: (lat: number, lon: number): Pt => [(lon - lon0) * kx, (lat - lat0) * ky],
    toLatLon: ([x, y]: Pt) => ({ lat: lat0 + y / ky, lon: lon0 + x / kx }),
  };
}

export const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const lerp = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
export const round1 = ([x, y]: Pt): Pt => [Math.round(x * 10) / 10, Math.round(y * 10) / 10];

export function pathLength(pts: Pt[]) {
  let sum = 0;
  for (let i = 1; i < pts.length; i++) sum += dist(pts[i - 1], pts[i]);
  return sum;
}

/** Closest point to p on segment ab, as a fraction of ab. */
export function projectOnto(p: Pt, a: Pt, b: Pt) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
  const at = lerp(a, b, t);
  return { t, at, d: dist(p, at) };
}

/** Cut a ring to the square |x|,|y| <= h (Sutherland-Hodgman). */
export function clipRing(ring: Ring, h: number): Ring {
  const sides: [(p: Pt) => number][] = [[(p) => p[0] + h], [(p) => h - p[0]], [(p) => p[1] + h], [(p) => h - p[1]]];
  let out = ring;
  for (const [inside] of sides) {
    const src = out;
    out = [];
    for (let i = 0; i < src.length; i++) {
      const a = src[i];
      const b = src[(i + 1) % src.length];
      const da = inside(a);
      const db = inside(b);
      if (da >= 0) out.push(a);
      if (da >= 0 !== db >= 0) out.push(lerp(a, b, da / (da - db)));
    }
    if (out.length === 0) return [];
  }
  return out;
}

/** Douglas-Peucker. Keeps the first and last point. */
export function simplify(pts: Pt[], tol: number): Pt[] {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [i, j] = stack.pop()!;
    spend(3 * (j - i));
    let worst = tol;
    let at = -1;
    for (let k = i + 1; k < j; k++) {
      const d = projectOnto(pts[k], pts[i], pts[j]).d;
      if (d > worst) {
        worst = d;
        at = k;
      }
    }
    if (at > 0) {
      keep[at] = 1;
      stack.push([i, at], [at, j]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}

/** Simplify a closed ring without collapsing it. */
export function simplifyRing(ring: Ring, tol: number): Ring {
  if (ring.length < 5) return ring;
  let far = 0;
  for (let i = 1; i < ring.length; i++) if (dist(ring[0], ring[i]) > dist(ring[0], ring[far])) far = i;
  if (far === 0) return [];
  const a = simplify(ring.slice(0, far + 1), tol);
  const b = simplify([...ring.slice(far), ring[0]], tol);
  return [...a, ...b.slice(1, -1)];
}

const CELL = 40;
/** Rows are thin, so a look along one meets few edges. */
const ROW = 8;

/** Fast "is this point inside" and "where does this segment cross an edge" over many polygons. */
export class PolyIndex {
  private segs: { a: Pt; b: Pt; poly: number }[] = [];
  private grid = new Map<string, number[]>();
  private rows = new Map<number, number[]>();
  readonly empty: boolean;

  constructor(polys: Poly[]) {
    polys.forEach((poly, pi) => {
      for (const ring of poly) {
        for (let i = 0; i < ring.length; i++) {
          const a = ring[i];
          const b = ring[(i + 1) % ring.length];
          if (a[0] === b[0] && a[1] === b[1]) continue;
          const y0 = Math.floor(Math.min(a[1], b[1]) / ROW);
          const y1 = Math.floor(Math.max(a[1], b[1]) / ROW);
          spend(10 + 2 * (y1 - y0));
          const id = this.segs.push({ a, b, poly: pi }) - 1;
          this.eachCell(a, b, (key) => {
            const cell = this.grid.get(key);
            if (cell) cell.push(id);
            else this.grid.set(key, [id]);
          });
          for (let y = y0; y <= y1; y++) {
            const row = this.rows.get(y);
            if (row) row.push(id);
            else this.rows.set(y, [id]);
          }
        }
      }
    });
    this.empty = this.segs.length === 0;
  }

  private eachCell(a: Pt, b: Pt, fn: (key: string) => void) {
    const x0 = Math.floor(Math.min(a[0], b[0]) / CELL);
    const x1 = Math.floor(Math.max(a[0], b[0]) / CELL);
    const low = Math.min(a[1], b[1]);
    const high = Math.max(a[1], b[1]);
    const y0 = Math.floor(low / CELL);
    const y1 = Math.floor(high / CELL);
    spend(10 * (x1 - x0 + y1 - y0 + 1)); // looking up a square costs more than the other steps
    if (x0 === x1 || y0 === y1) {
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) fn(x + "," + y);
      return;
    }
    // Only the squares the line goes through. A long line at a slant would otherwise fill the whole box around it.
    const slope = (b[1] - a[1]) / (b[0] - a[0]);
    for (let x = x0; x <= x1; x++) {
      const left = a[1] + (x * CELL - a[0]) * slope;
      const right = left + CELL * slope;
      const from = Math.max(low, Math.min(left, right) - 0.001);
      const to = Math.min(high, Math.max(left, right) + 0.001);
      for (let y = Math.floor(from / CELL); y <= Math.floor(to / CELL); y++) fn(x + "," + y);
    }
  }

  contains(p: Pt): boolean {
    const row = this.rows.get(Math.floor(p[1] / ROW));
    if (!row) return false;
    spend(row.length);
    const odd = new Set<number>();
    let hits = 0;
    for (const id of row) {
      const { a, b, poly } = this.segs[id];
      if (a[1] > p[1] !== b[1] > p[1] && p[0] < a[0] + ((p[1] - a[1]) / (b[1] - a[1])) * (b[0] - a[0])) {
        hits++;
        if (odd.has(poly)) odd.delete(poly);
        else odd.add(poly);
      }
    }
    spend(5 * hits);
    return odd.size > 0;
  }

  /** Same as contains, but forgives hairline gaps between neighbouring polygons. */
  near(p: Pt, slack: number): boolean {
    return (
      this.contains(p) ||
      this.contains([p[0] + slack, p[1]]) ||
      this.contains([p[0] - slack, p[1]]) ||
      this.contains([p[0], p[1] + slack]) ||
      this.contains([p[0], p[1] - slack])
    );
  }

  /** Fractions along ab where it crosses a polygon edge. */
  crossings(a: Pt, b: Pt): number[] {
    const ts = new Set<number>();
    const seen = new Set<number>();
    const rx = b[0] - a[0];
    const ry = b[1] - a[1];
    this.eachCell(a, b, (key) => {
      const ids = this.grid.get(key) ?? [];
      spend(3 * ids.length);
      for (const id of ids) {
        if (seen.has(id)) continue;
        seen.add(id);
        const { a: c, b: d } = this.segs[id];
        const sx = d[0] - c[0];
        const sy = d[1] - c[1];
        const den = rx * sy - ry * sx;
        if (den === 0) continue;
        const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / den;
        const u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / den;
        if (t > 0 && t < 1 && u >= 0 && u <= 1) ts.add(t);
      }
    });
    return [...ts].sort((p, q) => p - q);
  }
}
