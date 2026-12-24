import type { Pt } from "./types";

/** Everything here is in screen units (pixels), y down. */
export interface Sign {
  /** Places on the drawing this sign may sit next to, best first. */
  at: Pt[];
  width: number;
  /** Two lines are taller than one. */
  high?: number;
}
type Box = [number, number, number, number]; // left, top, right, bottom
const cover = (a: Box, b: Box) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));

/** Puts each sign where it hides the least: off the walks, off the pins and other signs, and inside the picture. */
export function placeSigns(signs: (Sign | null)[], walk: Pt[], taken: Box[], view: Box): (Pt | null)[] {
  const used = [...taken];
  return signs.map((s) => {
    if (!s) return null;
    const half = (s.high ?? 24) / 2;
    let best: { at: Pt; cost: number } | null = null;
    s.at.forEach((a, turn) => {
      for (const reach of [0, 16, 36]) {
        const [dx, dy] = [s.width / 2 + 14 + reach, half + 15 + reach];
        for (const [x, y] of [[0, dy], [0, -dy], [dx, 0], [-dx, 0], [dx, dy], [-dx, dy], [dx, -dy], [-dx, -dy], [dx / 2, dy], [-dx / 2, dy], [dx / 2, -dy], [-dx / 2, -dy]]) {
          const at: Pt = [a[0] + x, a[1] + y];
          const box: Box = [at[0] - s.width / 2 - 4, at[1] - half - 4, at[0] + s.width / 2 + 4, at[1] + half + 4];
          const area = (box[2] - box[0]) * (box[3] - box[1]);
          const hidden = walk.filter((p) => p[0] > box[0] && p[0] < box[2] && p[1] > box[1] && p[1] < box[3]).length;
          const cost = hidden * 7 + used.reduce((n, b) => n + cover(box, b) / 8, 0) + (area - cover(box, view)) / 4 + reach / 3 + turn / 2 + (x && y ? 2 : 0);
          if (!best || cost < best.cost) best = { at, cost };
        }
      }
    });
    const { at } = best!;
    used.push([at[0] - s.width / 2 - 2, at[1] - half - 2, at[0] + s.width / 2 + 2, at[1] + half + 2]);
    return at;
  });
}
