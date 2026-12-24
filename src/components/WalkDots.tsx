import type { Walks } from "./Method";

export type Kind = "out" | "unsure" | "none" | "around" | "left";
const STEP = 14;

/** Shape carries the meaning as well as color, so it reads without either red or green. */
export function Mark({ kind, x, y }: { kind: Kind; x: number; y: number }) {
  if (kind === "none") return <path d={`M${x - 4} ${y - 4}l8 8m0-8l-8 8`} stroke="var(--wet)" strokeWidth="3" strokeLinecap="round" />;
  if (kind === "unsure") return <path d={`M${x - 4} ${y + 4}l8 -8`} stroke="var(--wet)" strokeWidth="3" strokeLinecap="round" />;
  if (kind === "around") return <circle cx={x} cy={y} r="3.9" fill="none" stroke="var(--dry)" strokeWidth="3.2" />;
  return <circle cx={x} cy={y} r={kind === "out" ? 3.4 : 1.6} fill="var(--ink)" fillOpacity={kind === "out" ? 0.55 : 0.6} />;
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
      {/* Two shapes of the same marks: tall for a phone, wide for a laptop. */}
      {[{ across: 25, show: "lg:hidden" }, { across: 50, show: "max-lg:hidden" }].map(({ across, show }) => (
        <svg key={across} viewBox={`0 0 ${across * STEP} ${Math.ceil(all.length / across) * STEP}`} className={`w-full ${show}`} aria-hidden>
          {all.map((kind, i) => (
            <g key={i}>
              <title>{words[kind]}</title>
              <rect x={(i % across) * STEP} y={Math.floor(i / across) * STEP} width={STEP} height={STEP} fill="transparent" />
              <Mark kind={kind} x={(i % across) * STEP + STEP / 2} y={Math.floor(i / across) * STEP + STEP / 2} />
            </g>
          ))}
        </svg>
      ))}
      <ul className="grid gap-x-10 gap-y-1.5 sm:grid-cols-2 lg:grid-cols-3">
        {counts.map(([kind, count]) => (
          <li key={kind} data-kind={kind} className="flex items-start gap-2 text-[15px]">
            <svg viewBox="0 0 14 14" className="mt-[0.25em] h-3.5 w-3.5 shrink-0" aria-hidden><Mark kind={kind} x={7} y={7} /></svg>
            <span><strong className="tabular-nums">{count}</strong> {words[kind]}</span>
          </li>
        ))}
      </ul>
    </figure>
  );
}
