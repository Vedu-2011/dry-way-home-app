import { BRIDGE, DRY, UNMAPPED, WET, type Cls, type Poly, type Pt } from "../types";
import { dist, lerp, PolyIndex } from "./geometry";

/** Neighbouring FEMA polygons can leave hairline gaps after simplifying; this closes them. */
const GAP = 1.5;
/** Pieces shorter than this are rounding noise at a shared corner. */
const SLIVER = 0.05;

export class Flood {
  private zones: PolyIndex;
  private covered: PolyIndex | null;

  constructor(zones: Poly[], covered: Poly[] | null) {
    this.zones = new PolyIndex(zones);
    this.covered = covered ? new PolyIndex(covered) : null;
  }

  at(p: Pt): Cls {
    if (this.zones.contains(p)) return WET;
    if (this.covered && !this.covered.near(p, GAP)) return UNMAPPED;
    return DRY;
  }

  /** Split ab wherever the class changes. Returns fractions with the class of each piece. */
  split(a: Pt, b: Pt, bridge = false): { t0: number; t1: number; cls: Cls }[] {
    const cuts = [...this.zones.crossings(a, b), ...(this.covered?.crossings(a, b) ?? [])].sort((p, q) => p - q);
    const len = dist(a, b);
    const out: { t0: number; t1: number; cls: Cls }[] = [];
    let t0 = 0;
    for (const t1 of [...cuts, 1]) {
      if ((t1 - t0) * len < SLIVER && t1 !== 1) continue;
      let cls = this.at(lerp(a, b, (t0 + t1) / 2));
      if (cls === WET && bridge) cls = BRIDGE;
      const last = out[out.length - 1];
      if (last && last.cls === cls) last.t1 = t1;
      else out.push({ t0, t1, cls });
      t0 = t1;
    }
    return out;
  }
}
