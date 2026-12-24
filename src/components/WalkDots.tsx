import type { Walks } from "./Method";

export type Kind = "out" | "unsure" | "none" | "around" | "left";
const STEP = 14;
const ACROSS = 30;

/** Shape carries the meaning as well as color, so it reads without either red or green. */
export function Mark({ kind, x, y }: { kind: Kind; x: number; y: number }) {
  if (kind === "none") return <path d={`M${x - 4} ${y - 4}l8 8m0-8l-8 8`} stroke="var(--wet)" strokeWidth="3" strokeLinecap="round" />;
  if (kind === "unsure") return <path d={`M${x - 4} ${y + 4}l8 -8`} stroke="var(--wet)" strokeWidth="3" strokeLinecap="round" />;
  if (kind === "around") return <circle cx={x} cy={y} r="3.9" fill="none" stroke="var(--dry)" strokeWidth="3.2" />;
  return <circle cx={x} cy={y} r={kind === "out" ? 3.4 : 1.6} fill="var(--ink)" fillOpacity={kind === "out" ? 0.42 : 0.6} />;
}

export const dotCounts = (w: Pick<Walks, "crosses" | "dryFound" | "noneFound" | "crossCannotTell" | "noCorner" | "cannotTell">): [Kind, number][] => [
  ["none", w.noneFound],
  ["unsure", w.crossCannotTell],
  ["around", w.dryFound.k],
  ["out", w.crosses.n - w.crosses.k],
  ["left", w.noCorner + w.cannotTell],
];

/** The whole sample at once: one mark for each school. */
export function WalkDots({ walks: w, words }: { walks: Walks; words: Record<Kind | "label", string> }) {
  const counts = dotCounts(w).filter(([, count]) => count > 0);
  const all = counts.flatMap(([kind, count]) => Array<Kind>(count).fill(kind));
  return (
    <figure className="grid gap-3" data-testid="dots" data-marks={all.length}>
      <figcaption className="font-semibold">{words.label}</figcaption>
      <svg viewBox={`0 0 ${ACROSS * STEP} ${Math.ceil(all.length / ACROSS) * STEP}`} className="w-full" aria-hidden>
        {all.map((kind, i) => (
          <g key={i}>
            <title>{words[kind]}</title>
            <rect x={(i % ACROSS) * STEP} y={Math.floor(i / ACROSS) * STEP} width={STEP} height={STEP} fill="transparent" />
            <Mark kind={kind} x={(i % ACROSS) * STEP + STEP / 2} y={Math.floor(i / ACROSS) * STEP + STEP / 2} />
          </g>
        ))}
      </svg>
      <ul className="grid gap-1.5 sm:grid-cols-2">
        {counts.map(([kind, count]) => (
          <li key={kind} data-kind={kind} className="flex items-baseline gap-2 text-[15px]">
            <svg viewBox="0 0 14 14" className="h-3.5 w-3.5 shrink-0 self-center" aria-hidden><Mark kind={kind} x={7} y={7} /></svg>
            <span><strong className="tabular-nums">{count}</strong> {words[kind]}</span>
          </li>
        ))}
      </ul>
    </figure>
  );
}
