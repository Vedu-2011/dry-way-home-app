"use client";
import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import type { Lang } from "@/lib/format";
import { distance } from "@/lib/format";
import { COPY } from "@/lib/copy";
import { dist, lerp, pathLength } from "@/lib/engine/geometry";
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
  /** no walk and no street names yet (behind the headline) */
  quiet?: boolean;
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

  const layers = useMemo(
    () => (
      <>
        {/* Dots everywhere, then mapped ground painted over them. A mask would be shorter, but PDFs get masks wrong. */}
        <path d={base.gap} fill="url(#dots)" />
        {base.covered.map((d, i) => <path key={i} d={d} fill="var(--land)" stroke="var(--land)" strokeWidth={2} fillRule="evenodd" />)}
        <path d={base.water} fill="var(--water)" />
        <path d={base.creeks} fill="none" stroke="var(--water)" strokeWidth={5} strokeLinejoin="round" />
        {base.zones.map((d, i) => <path key={i} d={d} fill="var(--zone)" fillRule="evenodd" />)}
        {base.zones.map((d, i) => <path key={i} d={d} fill="url(#waves)" fillRule="evenodd" />)}
        <g fill="none" stroke="var(--street)" strokeLinecap="round" strokeLinejoin="round">
          <path d={base.path} strokeWidth={2.4} strokeOpacity={0.75} />
          <path d={base.service} strokeWidth={4} strokeOpacity={0.75} />
          <path d={base.street} strokeWidth={9} />
        </g>
      </>
    ),
    [base],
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
  const pin = (p: Pt) => `translate(${X(p)} ${Y(p)}) scale(${u * big})`;
  const tip = !usual || clock === Infinity || clock <= 0 ? null : detour > 0 && otherPts ? upTo(otherPts, pathLength(otherPts) * detour).at(-1)! : upTo(usual, walked).at(-1)!;
  const cutAt = answer?.usual?.cut?.at ?? null;
  const doubt = answer?.usual?.pieces.filter((p) => p.cls === BRIDGE || p.cls === UNMAPPED) ?? [];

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

  return (
    <svg
      ref={svg}
      className={props.className}
      viewBox={`${view.x - view.span / 2} ${-view.y - view.span / 2} ${view.span} ${view.span}`}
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
      <defs>
        <pattern id="waves" width={26} height={14} patternUnits="userSpaceOnUse">
          <path d="M0 7q6.5-5 13 0t13 0" fill="none" stroke="var(--zone-line)" strokeWidth={1.6} />
        </pattern>
        <pattern id="dots" width={18} height={18} patternUnits="userSpaceOnUse">
          <circle cx={9} cy={9} r={2} fill="var(--ink)" fillOpacity={0.35} />
        </pattern>
      </defs>
      {layers}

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

      {usual && !quiet && (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {wet > 0 && (
            <g opacity={wet}>
              {answer!.usual!.pieces.map((p, i) => (
                <path key={i} d={line(p.pts)} stroke={p.cls === WET ? "var(--wet)" : "var(--ink)"} strokeWidth={p.cls === WET ? w * 1.7 : w * 0.7} strokeDasharray={p.cls === WET ? `${w * 1.1} ${w * 2}` : `${w * 0.3} ${w * 1.8}`} />
              ))}
            </g>
          )}
          {otherPts && detour > 0 && (
            <>
              <path d={line(upTo(otherPts, pathLength(otherPts) * detour))} stroke="#fff" strokeWidth={w * 2.2} />
              <path d={line(upTo(otherPts, pathLength(otherPts) * detour))} stroke={answer!.dry ? "var(--dry)" : "var(--ink)"} strokeWidth={w * 1.3} strokeDasharray={answer!.dry ? undefined : `${w * 2} ${w * 2}`} />
            </>
          )}
          {walked > 0 && (
            <>
              <path d={line(upTo(usual, walked))} stroke="#fff" strokeWidth={w * 2.2} />
              <path d={line(upTo(usual, walked))} stroke={plain ? "var(--dry)" : "var(--ink)"} strokeWidth={w * 1.3} />
            </>
          )}
        </g>
      )}

        <g className="map-type" fontSize={13} fontWeight={650}>
          <g transform={pin([0, 0])}>
            <path d="M-1.5 0V-34H20L15-27L20-20H1.5V0Z" fill="var(--ink)" stroke="#fff" strokeWidth={2} paintOrder="stroke" />
            <circle r={5} fill="var(--ink)" stroke="#fff" strokeWidth={2} />
            <Tag x={0} y={18} text={t.school} />
          </g>
          {start && (
            <g transform={pin(start)}>
              <circle r={9} fill="#fff" stroke="var(--ink)" strokeWidth={5} />
              <Tag x={0} y={start[1] > 0 ? -26 : 26} text={t.start} />
            </g>
          )}
          {tip && <circle transform={pin(tip)} r={8} fill={detour > 0 && answer?.dry ? "var(--dry)" : "var(--ink)"} stroke="#fff" strokeWidth={3.5} />}
          {stopped && cutAt && (
            <g transform={pin(cutAt)}>
              <path d="M-7-7L7 7M7-7L-7 7" stroke="#fff" strokeWidth={9} strokeLinecap="round" />
              <path d="M-7-7L7 7M7-7L-7 7" stroke="var(--wet)" strokeWidth={5} strokeLinecap="round" />
              <Tag x={0} y={start && start[1] > cutAt[1] ? 26 : -26} text={wet >= 1 ? t.inZone(distance(answer!.usual!.wetLength, lang)) : t.zoneStarts} tone="var(--wet)" />
            </g>
          )}
          {stopped && !cutAt && doubt.length > 0 && (
            <g transform={pin(doubt[0].pts[0])}>
              <Tag x={0} y={start && start[1] > 0 ? 26 : -26} text={t.cls[doubt[0].cls]} />
            </g>
          )}
          {other && otherPts && detour >= 1 && (
            <g transform={pin(upTo(otherPts, other.length * 0.5).at(-1)!)}>
              <Tag x={other.pieces.length && upTo(otherPts, other.length * 0.5).at(-1)![0] < upTo(usual!, total * 0.5).at(-1)![0] ? -58 : 58} y={-20} text={answer!.dry ? `${t.dryWay}: ${distance(other.length, lang)}` : t.maybeWay} tone={answer!.dry ? "var(--dry)" : "var(--ink)"} />
            </g>
          )}
        </g>
    </svg>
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

function Tag({ x, y, text, tone = "var(--ink)" }: { x: number; y: number; text: string; tone?: string }) {
  const width = text.length * 6.7 + 14;
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={-width / 2} y={-12} width={width} height={24} rx={4} fill={tone} />
      <text textAnchor="middle" dy="0.36em" fill="#fff">{text}</text>
    </g>
  );
}
