"use client";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import type { Lang } from "@/lib/format";
import { distance } from "@/lib/format";
import { COPY } from "@/lib/copy";
import { dist, lerp, pathLength } from "@/lib/engine/geometry";
import type { Corner } from "@/lib/engine/route";
import { placeSigns } from "@/lib/labels";
import HOUSES from "../../data/houses.json";
import { Mark } from "./WalkDots";
import { BRIDGE, UNMAPPED, WET, type Answer, type Area, type Pt, type Ring, type Route } from "@/lib/types";

const X = (p: Pt) => p[0].toFixed(1);
const Y = (p: Pt) => (-p[1]).toFixed(1);
const line = (pts: Pt[]) => (pts.length ? "M" + pts.map((p) => `${X(p)} ${Y(p)}`).join("L") : "");
const rings = (list: Ring[]) => list.map((r) => line(r) + "Z").join("");
const pointsOf = (r: Route) => r.pieces.flatMap((p, i) => (i ? p.pts.slice(1) : p.pts));

/** The first `d` meters of a line. */
function upTo(pts: Pt[], d: number): Pt[] {
  const out: Pt[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const len = dist(pts[i - 1], pts[i]);
    if (len >= d) {
      out.push(lerp(pts[i - 1], pts[i], len ? d / len : 0));
      return out;
    }
    d -= len;
    out.push(pts[i]);
  }
  return out;
}

export interface View {
  x: number;
  y: number;
  span: number;
}
/** A view that holds every point, with room around it. */
export function frame(pts: Pt[], pad = 1.5, drop = 0.07): View {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const span = Math.max(420, Math.max(x1 - x0, y1 - y0) * pad);
  // A little lower than center, so the bar at the top of the screen covers streets and not the walk.
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2 + span * drop, span };
}

/** What the drawing has reached at a given time, for the big number beside the map. */
export function progress(a: Answer, clock: number) {
  const total = a.usual?.length ?? 0;
  if (a.kind === "usual-dry") return { step: "walk" as const, meters: total * ease(clock / WALK) };
  // A walk that only meets a bridge or unmapped ground never counts feet in the zone.
  const wet = a.usual?.wetLength ?? 0;
  const way = a.dry ?? a.maybe;
  if (clock < WALK + PAUSE || (!wet && (!way || clock < WALK + PAUSE + WETTING))) return { step: "walk" as const, meters: stopOf(a) * ease(clock / WALK) };
  if ((clock < WALK + PAUSE + WETTING + 300 && wet) || !way) return { step: "wet" as const, meters: wet * ease((clock - WALK - PAUSE) / WETTING) };
  return { step: "detour" as const, dry: !!a.dry, meters: way.length * ease((clock - WALK - PAUSE - WETTING) / DETOUR) };
}
// Stop where the zone cuts the walk. A bridge or a gap in the map stops it too.
const stopOf = (a: Answer) => (a.usual ? (a.usual.cut?.along ?? firstDoubt(a.usual)) : 0);

/** Times in ms. The whole drawing is over in under six seconds. */
const WALK = 2100;
const PAUSE = 500;
const WETTING = 500;
const DETOUR = 1900;
export const drawTime = (a: Answer) => (!a.usual ? 0 : a.kind === "usual-dry" ? WALK : WALK + PAUSE + WETTING + (a.dry || a.maybe ? DETOUR : 0));
const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

/** Longest straight-ish stretch of each big street, for its label. */
function streetLabels(area: Area) {
  const best = new Map<string, { len: number; at: Pt; angle: number; total: number }>();
  for (const [a, b, , way] of area.edges) {
    const w = area.ways[way];
    if (!w.name || w.kind !== "street") continue;
    const [p, q] = [area.nodes[a], area.nodes[b]];
    const len = dist(p, q);
    const had = best.get(w.name);
    const total = (had?.total ?? 0) + len;
    if (!had || len > had.len) {
      let angle = (Math.atan2(-(q[1] - p[1]), q[0] - p[0]) * 180) / Math.PI;
      if (angle > 90) angle -= 180;
      if (angle < -90) angle += 180;
      best.set(w.name, { len, at: lerp(p, q, 0.5), angle, total });
    } else had.total = total;
  }
  return [...best].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.total - a.total);
}

export function WalkMap(props: {
  area: Area;
  start: Pt | null;
  answer: Answer | null;
  view: View;
  onView?: (v: View) => void;
  onStart?: (p: Pt) => void;
  /** ms since the drawing began. Infinity = finished. */
  clock: number;
  lang: Lang;
  /** the walk is only hinted at, with no signs or street names on it (behind the headline) */
  quiet?: boolean;
  /** Every corner nearby, marked by what its walk to school does. */
  corners?: Corner[];
  /** Plain colors only. Paper gets this one. */
  flat?: boolean;
  /** height in pixels at the top that the menu covers */
  under?: number;
  className?: string;
}) {
  const { area, start, answer, view, onView, onStart, clock, lang, quiet } = props;
  const t = COPY[lang];
  const svg = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ w: 375, h: 375 });
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const seen = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect;
      if (width && height) setSize({ w: width, h: height });
    });
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  /** meters per screen pixel */
  const u = view.span / Math.min(size.w, size.h);

  const base = useMemo(() => {
    const by = { street: "", path: "", service: "" };
    for (const [a, b, , way] of area.edges) by[area.ways[way].kind] += `M${X(area.nodes[a])} ${Y(area.nodes[a])}L${X(area.nodes[b])} ${Y(area.nodes[b])}`;
    const h = area.half + 60;
    return {
      ...by,
      zones: area.zones.map(rings),
      gap: `M${-h} ${-h}H${h}V${h}H${-h}Z`,
      covered: area.covered.map(rings),
      water: rings(area.waterAreas),
      creeks: area.waterLines.map(line).join(""),
      labels: streetLabels(area),
    };
  }, [area]);

  const model = area.school.id === MODEL;
  const lit = !props.flat;
  const houses = useHouses(lit && !model ? area.school.id : "");
  const layers = useMemo(
    () => (
      <>
        {/* Dots everywhere, then mapped ground painted over them. A mask would be shorter, but PDFs get masks wrong. */}
        <path d={base.gap} fill="url(#dots)" />
        {base.covered.map((d, i) => <path key={i} d={d} fill="var(--land)" stroke="var(--land)" strokeWidth={2} fillRule="evenodd" />)}
        <path d={base.water} fill="var(--water)" />
        <path d={base.creeks} fill="none" stroke="var(--water)" strokeWidth={5} strokeLinejoin="round" />
        {/* The zone is cut into the ground: a dark bank on the side the light comes from, a lit lip on the other. */}
        {lit && <g transform="translate(1.6 2.4)">{base.zones.map((d, i) => <path key={i} d={d} fill="var(--lip)" fillRule="evenodd" />)}</g>}
        {base.zones.map((d, i) => <path key={i} d={d} fill={lit ? "var(--bank)" : "var(--zone)"} fillRule="evenodd" />)}
        {lit && <clipPath id="cut">{base.zones.map((d, i) => <path key={i} d={d} clipRule="evenodd" />)}</clipPath>}
        <g clipPath={lit ? "url(#cut)" : undefined}>
          <g transform={lit ? "translate(4 5)" : undefined}>
            {lit && base.zones.map((d, i) => <path key={i} d={d} fill="var(--zone)" fillRule="evenodd" />)}
            {base.zones.map((d, i) => <path key={i} d={d} fill={lit ? "url(#glints)" : "url(#waves)"} fillRule="evenodd" />)}
          </g>
        </g>
        <g fill="none" stroke="var(--street)" strokeLinecap="round" strokeLinejoin="round">
          {lit && (
            <g stroke="var(--shade)" transform="translate(1.7 2.3)">
              <path d={base.path} strokeWidth={2.4} />
              <path d={base.service} strokeWidth={4} />
              <path d={base.street} strokeWidth={10} />
            </g>
          )}
          <path d={base.path} strokeWidth={2.4} strokeOpacity={lit ? 1 : 0.75} />
          <path d={base.service} strokeWidth={4} strokeOpacity={lit ? 1 : 0.75} />
          <path d={base.street} strokeWidth={lit ? 10 : 9} />
        </g>
        {houses && (
          <g>
            <path d={houses.houses + houses.school} fill="rgb(70 42 4 / 0.16)" transform="translate(7.5 9)" />
            <path d={houses.houses + houses.school} fill="rgb(70 42 4 / 0.3)" transform="translate(4 5)" />
            <path d={houses.houses} fill="#c3a679" />
            <path d={houses.houses} fill="#fbf0da" stroke="#fffaf0" strokeWidth={0.5} transform="translate(-1.4 -2.6)" />
            <path d={houses.school} fill="#a85a0c" />
            <path d={houses.school} fill="#ec9a34" transform="translate(-1.8 -3.4)" />
          </g>
        )}
        {/* The lamp stands at the top left, as it does for the model. */}
        {lit && !model && <path d={base.gap} fill="url(#lamp)" />}
      </>
    ),
    [base, lit, houses, model],
  );

  const usual = useMemo(() => (answer?.usual ? pointsOf(answer.usual) : null), [answer]);
  const other = answer?.kind === "dry-found" ? answer.dry : (answer?.maybe ?? null);
  const otherPts = useMemo(() => (other ? pointsOf(other) : null), [other]);

  const plain = answer?.kind === "usual-dry";
  const total = answer?.usual?.length ?? 0;
  const stopAt = answer ? stopOf(answer) : 0;
  const walked = plain ? total * ease(clock / WALK) : stopAt * ease(clock / WALK);
  const stopped = !plain && clock >= WALK * 0.95;
  const wet = ease((clock - WALK - PAUSE) / WETTING);
  const detour = ease((clock - WALK - PAUSE - WETTING) / DETOUR);

  // Lines and signs grow on a projector.
  const big = Math.min(1.45, Math.max(1, Math.min(size.w, size.h) / 750));
  const w = 5 * u * big;
  /** The walk stands a little above the ground, so it throws a shadow too. */
  const cast = { stroke: props.flat ? "none" : "rgb(70 42 4 / 0.34)", strokeWidth: w * 2.3, transform: `translate(${w * 0.55} ${w * 0.75})` };
  const pin = (p: Pt) => `translate(${X(p)} ${Y(p)}) scale(${u * big})`;
  const tip = !usual || clock === Infinity || clock <= 0 ? null : detour > 0 && otherPts ? upTo(otherPts, pathLength(otherPts) * detour).at(-1)! : upTo(usual, walked).at(-1)!;
  const cutAt = answer?.usual?.cut?.at ?? null;
  const doubt = answer?.usual?.pieces.filter((p) => p.cls === BRIDGE || p.cls === UNMAPPED) ?? [];

  const words = {
    zone: cutAt && answer ? (wet >= 1 ? t.inZone(distance(answer.usual!.wetLength, lang)) : t.zoneStarts) : "",
    other: other ? (answer!.dry ? `${t.dryWay}: ${distance(other.length, lang)}` : t.maybeWay) : "",
    doubt: !cutAt && doubt.length ? t.cls[doubt[0].cls] : "",
  };
  const { under = 0 } = props;
  const signs = useMemo(() => {
    const s = u * big;
    const at = (p: Pt): Pt => [p[0] / s, -p[1] / s];
    const along = (pts: Pt[], parts: number[]) => parts.map((f) => at(upTo(pts, pathLength(pts) * f).at(-1)!));
    const walk = [usual, otherPts].flatMap((pts) => (pts ? along(pts, Array.from({ length: 80 }, (_, i) => i / 79)) : []));
    const [w, h] = [(size.w * u) / s / 2, (size.h * u) / s / 2];
    const [cx, cy] = at([view.x, view.y]);
    const wetPiece = answer?.usual?.pieces.filter((p) => p.cls === WET).sort((a, b) => b.length - a.length)[0];
    const zoneSign = cutAt ? t.inZone(distance(answer!.usual!.wetLength, lang)) : "";
    const taken: [number, number, number, number][] = [
        [-4, -36, 22, 6],
        // the zoom buttons and the map credit sit on top of the drawing
        ...(onStart ? [[cx + w - 68 / big, cy + h - 130 / big, cx + w, cy + h], [cx - w, cy + h - 40 / big, cx - w + 150 / big, cy + h]] as [number, number, number, number][] : []),
        ...(start ? [[at(start)[0] - 12, at(start)[1] - 12, at(start)[0] + 12, at(start)[1] + 12] as [number, number, number, number]] : []),
      ];
    const edge: [number, number, number, number] = [cx - w + 4, cy - h + 4 + under / big, cx + w - 4, cy + h - 4];
    const placed = placeSigns(
      [
        { at: [[0, 0]], width: wide(t.school) },
        start ? { at: [at(start)], width: wide(t.start) } : null,
        cutAt && quiet ? { at: wetPiece ? along(wetPiece.pts, [0.5, 0.4, 0.6, 0.25, 0.75]) : [at(cutAt)], width: wide(t.zone) } : cutAt ? { at: [...(wetPiece ? along(wetPiece.pts, [0.5, 0.4, 0.6, 0.25, 0.75]) : [at(cutAt)])], ...sized(zoneSign) } : null,
        otherPts && !quiet ? { at: along(otherPts, [0.5, 0.4, 0.6, 0.3, 0.7]), ...sized(words.other) } : null,
        words.doubt && !quiet ? { at: along(doubt[0].pts, [0.5, 0, 1]), width: wide(words.doubt) } : null,
      ],
      walk,
      taken,
      edge,
    );
    // "Flood zone starts here" shows before the last three, so only what is drawn by then is in its way.
    const soFar = cutAt && usual ? along(upTo(usual, answer!.usual!.cut!.along), Array.from({ length: 80 }, (_, i) => i / 79)) : [];
    placed.push(cutAt && !quiet ? placeSigns([{ at: [[0, 0]], width: wide(t.school) }, start ? { at: [at(start)], width: wide(t.start) } : null, { at: [at(cutAt)], width: wide(t.zoneStarts) }], soFar, taken, edge)[2] : null);
    return placed.map((p): Pt | null => p && [p[0] * s, -p[1] * s]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usual, otherPts, answer, start, view, size, u, big, lang, quiet, under, words.other, words.doubt, !onStart]);

  // --- tap, drag, keys ---
  const drag = useRef<{ id: number; x: number; y: number; view: View; moved: boolean } | null>(null);
  const toMap = (cx: number, cy: number): Pt => {
    const box = svg.current!.getBoundingClientRect();
    return [view.x + (cx - box.left - box.width / 2) * u, view.y - (cy - box.top - box.height / 2) * u];
  };
  const down = (e: PointerEvent) => {
    if (!onStart || !e.isPrimary) return;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, view, moved: false };
    svg.current!.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const [dx, dy] = [e.clientX - d.x, e.clientY - d.y];
    if (!d.moved && Math.hypot(dx, dy) < 8) return;
    d.moved = true;
    onView?.(keep({ ...d.view, x: d.view.x - dx * u, y: d.view.y + dy * u }, area));
  };
  const up = (e: PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (d && !d.moved) onStart?.(toMap(e.clientX, e.clientY));
  };

  const viewBox = `${view.x - view.span / 2} ${-view.y - view.span / 2} ${view.span} ${view.span}`;
  return (
    <div className={`town ${props.className ?? ""}`} style={{ "--vx": view.x, "--vy": view.y, "--span": view.span } as CSSProperties}>
    <div className="ground">
    <svg aria-hidden className="absolute inset-0 h-full w-full" viewBox={viewBox} preserveAspectRatio="xMidYMid meet">
      <defs>
        <pattern id="waves" width={44} height={30} patternUnits="userSpaceOnUse">
          <path d="M4 9q5-4 10 0t10 0M26 24q5-4 10 0t6 1" fill="none" stroke="var(--zone-line)" strokeWidth={1.5} strokeLinecap="round" strokeOpacity={0.75} />
        </pattern>
        <pattern id="glints" width={37} height={31} patternUnits="userSpaceOnUse">
          <path d="M3 5h2.6M17 2h1.6M29 9h3M9 15h1.8M22 18h2.8M33 24h1.5M5 26h2.2M16 28h1.4" stroke="#a9d6ee" strokeWidth={0.9} strokeLinecap="round" strokeOpacity={0.8} />
        </pattern>
        <radialGradient id="lamp" cx="0.36" cy="0.34" r="0.62">
          <stop offset="0" stopColor="#ffe9b8" stopOpacity={0.3} />
          <stop offset="0.45" stopColor="#ffe9b8" stopOpacity={0} />
          <stop offset="1" stopColor="#5c3a08" stopOpacity={0.3} />
        </radialGradient>
        <pattern id="dots" width={18} height={18} patternUnits="userSpaceOnUse">
          <circle cx={9} cy={9} r={2} fill="var(--ink)" fillOpacity={0.35} />
        </pattern>
      </defs>
      {layers}
    </svg>
    {model && <Model filling={quiet} />}
    </div>
    <svg
      ref={svg}
      className="absolute inset-0 h-full w-full"
      viewBox={viewBox}
      preserveAspectRatio="xMidYMid meet"
      {...(onStart
        ? {
            role: "application",
            tabIndex: 0,
            "aria-label": t.mapLabel,
            style: { touchAction: "none", cursor: "crosshair" },
            onPointerDown: down,
            onPointerMove: move,
            onPointerUp: up,
            onPointerCancel: () => (drag.current = null),
            onKeyDown: (e) => {
              const step = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
              if (!step || !start) return;
              e.preventDefault();
              const size = e.shiftKey ? 100 : 25;
              onStart([start[0] + step[0] * size, start[1] + step[1] * size]);
            },
          }
        : { role: "img", "aria-label": t.usualWalk })}
    >
      {!quiet && (
        <g aria-hidden className="map-type" fill="var(--ink)" fontSize={10.5 * u * big} fillOpacity={0.72}>
          {base.labels.slice(0, 26).map((l) =>
            l.len / u > l.name.length * 5.6 * big ? (
              <text key={l.name} transform={`translate(${X(l.at)} ${Y(l.at)}) rotate(${l.angle.toFixed(1)})`} textAnchor="middle" dy="0.35em" stroke="var(--street)" strokeWidth={3 * u * big} paintOrder="stroke">
                {l.name}
              </text>
            ) : null,
          )}
        </g>
      )}

      {quiet && usual && (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round" className="hint">
          <path d={line(usual)} {...cast} />
          <path d={line(usual)} stroke="#fff" strokeWidth={w * 2.3} />
          {answer!.usual!.pieces.map((p, i) => <path key={i} d={line(p.pts)} stroke={p.cls === WET ? "var(--wet)" : "var(--ink)"} strokeWidth={w * 1.3} />)}
        </g>
      )}

      {usual && !quiet && (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {wet > 0 && (
            <g opacity={wet}>
              <path d={line(usual)} stroke="#fff" strokeWidth={w * 1.9} />
              {answer!.usual!.pieces.map((p, i) => (
                <path key={i} d={line(p.pts)} stroke={p.cls === WET ? "var(--wet)" : "var(--ink)"} strokeWidth={p.cls === WET ? w * 1.7 : w * 0.7} strokeDasharray={p.cls === WET ? `${w * 1.1} ${w * 1.9}` : `${w * 0.1} ${w * 1.6}`} />
              ))}
            </g>
          )}
          {otherPts && detour > 0 && (
            <>
              <path d={line(upTo(otherPts, pathLength(otherPts) * detour))} {...cast} />
              <path d={line(upTo(otherPts, pathLength(otherPts) * detour))} stroke="#fff" strokeWidth={w * 2.2} />
              <path d={line(upTo(otherPts, pathLength(otherPts) * detour))} stroke={answer!.dry ? "var(--dry)" : "var(--ink)"} strokeWidth={w * 1.3} strokeDasharray={answer!.dry ? undefined : `${w * 2} ${w * 2}`} />
            </>
          )}
          {walked > 0 && (
            <>
              <path d={line(upTo(usual, walked))} {...cast} />
              <path d={line(upTo(usual, walked))} stroke="#fff" strokeWidth={w * 2.2} />
              <path d={line(upTo(usual, walked))} stroke={plain ? "var(--dry)" : "var(--ink)"} strokeWidth={w * 1.3} />
            </>
          )}
        </g>
      )}

      {props.corners && (
        <g data-testid="corners">
          {props.corners.map((c, i) => (
            <g key={i} transform={pin(c.at)}>
              {/* They come in the way the walk would reach them, nearest the school first. */}
              <g>
                <circle r={10} fill="#fffaf0" />
                <g transform="scale(1.25)"><Mark kind={MARK[c.kind]} x={0} y={0} /></g>
              </g>
            </g>
          ))}
        </g>
      )}

        <g className="map-type" fontSize={13} fontWeight={650}>
          <g transform={pin([0, 0])}>
            <path d="M-1.5 0V-34H20L15-27L20-20H1.5V0Z" fill="var(--ink)" stroke="#fff" strokeWidth={2} paintOrder="stroke" />
            <circle r={5} fill="var(--ink)" stroke="#fff" strokeWidth={2} />
          </g>
          {start && (
            <g transform={pin(start)}>
              <circle r={9} fill="#fff" stroke="var(--ink)" strokeWidth={5} />
            </g>
          )}
          {tip && <circle transform={pin(tip)} r={8} fill={detour > 0 && answer?.dry ? "var(--dry)" : "var(--ink)"} stroke="#fff" strokeWidth={3.5} />}
          {stopped && cutAt && (
            <g transform={pin(upTo(usual!, Math.max(0, stopAt - 11 * u * big)).at(-1)!)}>
              <path d="M-7-7L7 7M7-7L-7 7" stroke="#fff" strokeWidth={9} strokeLinecap="round" />
              <path d="M-7-7L7 7M7-7L-7 7" stroke="var(--wet)" strokeWidth={5} strokeLinecap="round" />
            </g>
          )}
          {signs[0] && <g transform={pin(signs[0])}><Tag text={t.school} /></g>}
          {signs[1] && <g transform={pin(signs[1])}><Tag text={t.start} /></g>}
          {quiet && signs[2] && <g transform={pin(signs[2])}><Tag text={t.zone} tone="var(--deep)" /></g>}
          {stopped && signs[wet >= 1 ? 2 : 5] && <g transform={pin(signs[wet >= 1 ? 2 : 5]!)}><Tag text={words.zone} tone="var(--wet)" /></g>}
          {detour >= 1 && signs[3] && <g transform={pin(signs[3])}><Tag text={words.other} tone={answer!.dry ? "var(--dry)" : "var(--ink)"} /></g>}
          {stopped && signs[4] && <g transform={pin(signs[4])}><Tag text={words.doubt} /></g>}
        </g>
    </svg>
    </div>
  );
}

/** The example school, whose neighborhood is also a scale model: public/model, made by scripts/hero. */
const MODEL = "080249000128";

/** Pictures of the model, laid on the map to the meter. While `filling`, the zone starts empty and the water comes in. */
function Model({ filling }: { filling?: boolean }) {
  const near = (dry: string, className: string) => (
    <picture>
      <source media="(min-width: 1024px)" srcSet={`/model/desk${dry}.webp`} />
      <img src={`/model/phone${dry}.webp`} alt="" draggable={false} fetchPriority="high" className={className} />
    </picture>
  );
  // The land farther out is a big file and mostly off the screen, so it waits until the page has loaded.
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const show = () => setWide(true);
    if (document.readyState === "complete") {
      const t = setTimeout(show);
      return () => clearTimeout(t);
    }
    addEventListener("load", show, { once: true });
    return () => removeEventListener("load", show);
  }, []);
  return (
    <>
      {wide && <img src="/model/wide.webp" alt="" draggable={false} className="model model-wide" />}
      {near("", "model")}
      {filling && near("-dry", "model model-dry")}
    </>
  );
}

function firstDoubt(r: Route) {
  let along = 0;
  for (const p of r.pieces) {
    if (p.cls === BRIDGE || p.cls === UNMAPPED) return along;
    along += p.length;
  }
  return r.length;
}

export function keep(v: View, area: Area): View {
  const span = Math.min(area.half * 2, Math.max(250, v.span));
  const c = (n: number) => Math.max(-area.half, Math.min(area.half, n));
  return { span, x: c(v.x), y: c(v.y) };
}

/** The same shapes as the count on the "How this works" page. */
export const MARK = { cross: "none", around: "around", clear: "out" } as const;

/** Real building outlines for the ready-made schools. Only a drawing: no answer reads them, and the map works without them. */
function useHouses(id: string) {
  const [got, setGot] = useState<{ id: string; houses: string; school: string } | null>(null);
  useEffect(() => {
    if (!HOUSES.includes(id)) return;
    const stop = new AbortController();
    fetch(`/houses/${id}.json`, { signal: stop.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setGot({ id, ...d }))
      .catch(() => {});
    return () => stop.abort();
  }, [id]);
  return got?.id === id ? got : null;
}

const wide = (text: string) => text.length * 6.7 + 14;
/** "What it is: how far" takes two lines, so it hides less of the map on a phone. */
const parts = (text: string) => text.split(/(?<=: )/);
const sized = (text: string) => ({ width: Math.max(...parts(text).map((p, i) => (i ? p.length * 10.5 + 18 : wide(p.trim())))), high: parts(text).length > 1 ? 45 : 24 });
function Tag({ text, tone = "var(--ink)" }: { text: string; tone?: string }) {
  const [what, far] = parts(text);
  if (far) {
    const { width, high } = sized(text);
    return (
      <>
        <rect x={-width / 2} y={-high / 2} width={width} height={high} rx={5} fill={tone} />
        <text textAnchor="middle" fill="#fff"><tspan x={0} y={-7}>{what}</tspan><tspan x={0} y={14} fontSize={19} fontWeight={850}>{far}</tspan></text>
      </>
    );
  }
  const width = wide(text);
  return (
    <>
      <rect x={-width / 2} y={-12} width={width} height={24} rx={4} fill={tone} />
      <text textAnchor="middle" dy="0.36em" fill="#fff">{text}</text>
    </>
  );
}

/** What the blue on the map is. Without this it reads as a river. */
export function ZoneKey({ area, lang, className }: { area: Area; lang: Lang; className?: string }) {
  if (!area.zones.length) return null;
  return (
    <p className={`flex items-center gap-2 ${className ?? ""}`}>
      <svg width="26" height="16" aria-hidden className="shrink-0 rounded-[3px]">
        <rect width="26" height="16" fill="var(--zone)" />
        <path d="M0 8q3.25-4 6.5 0t6.5 0t6.5 0t6.5 0" fill="none" stroke="var(--zone-line)" strokeWidth="1.8" />
      </svg>
      {COPY[lang].highZone}
    </p>
  );
}
