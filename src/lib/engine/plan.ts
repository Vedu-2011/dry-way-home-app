import { BRIDGE, MOST_PLACES, WET, type Answer, type Route } from "../types";
import { answer, meetingSpots, streetsToAvoid, type Net, type Spot } from "./route";

export interface PlanPlace extends Spot {
  /** The shortest walk there. `walk` is the length of the shortest one that stays out of the zone, which can be a long way round. */
  usual: Route | null;
  /** The shortest walk there stays outside the zone the whole way. */
  clear: boolean;
}

const LISTED = 12;
/** Walks to look for before giving up on one to fill in. In a very big map each one takes longer, so there are fewer. */
const LOOKS = 150;
const LOOKS_BIG = 1_200_000; // looks times pieces of street
/** As many streets as fit on one printed page, unless the walk itself needs more. */
const SHOWN = 6;

const indoorClear = (p: PlanPlace) => p.clear && p.kind !== "park";
const openToAll = (p: PlanPlace) => +["library", "community_centre", "townhall"].includes(p.kind);

/** The places a family can pick from, each with its shortest walk. The nearest 12, plus any found further on while the plan still needs one to fill in. `cut` means there were too many to look at them all. */
export function planList(net: Net): { places: PlanPlace[]; cut: boolean } {
  const seen = new Set<string>();
  const out: PlanPlace[] = [];
  let cut = net.area.places.length >= MOST_PLACES;
  let looks = Math.max(LISTED, Math.min(LOOKS, Math.floor(LOOKS_BIG / net.area.edges.length)));
  for (const s of meetingSpots(net)) {
    if (seen.has(s.name)) continue;
    seen.add(s.name);
    const extra = out.length >= LISTED;
    // Past the first 12, only a place that could be filled in is worth a look.
    if (extra && out.filter(indoorClear).length >= 2) break;
    if (extra && s.kind === "park") continue;
    if (looks-- <= 0) {
      cut = true;
      break;
    }
    // Asked the same way as on the walk page, so both give the same distances.
    const { kind, usual, dry } = answer(net, s.at);
    const clear = kind === "usual-dry";
    const place = { ...s, usual, walk: (clear ? usual : dry)?.length ?? null, clear };
    if (!extra || place.clear) out.push(place);
  }
  return { places: out, cut };
}
export const planPlaces = (net: Net) => planList(net).places;

/** What a first plan may fill in: indoor places whose own shortest walk stays outside the zone. Open-to-all places first, then nearest. */
export const suggested = (places: PlanPlace[]) => places.filter(indoorClear).sort((a, b) => openToAll(b) - openToAll(a) || a.usual!.length - b.usual!.length);

/**
 * Streets with a part in the zone, for the plan. Every one that a drawn walk uses is always in `shown`, even where the
 * walk only uses a part outside the zone. `shared` are those the way outside the zone uses. `more` counts what is left out.
 */
export function planStreets(net: Net, r: Answer | null) {
  const { edges, ways } = net.area;
  const wet = new Set(edges.filter((e) => e[2] === WET || e[2] === BRIDGE).map((e) => ways[e[3]].name));
  const used = (w: Route | null | undefined) => [...new Set(w?.pieces.map((p) => p.name))].filter((n): n is string => !!n && wet.has(n));
  const inZone = (r?.usual?.pieces ?? []).filter((p) => p.cls === WET || p.cls === BRIDGE).flatMap((p) => p.name ?? []);
  const shared = used(r?.kind === "dry-found" ? r.dry : r?.kind === "usual-dry" ? r.usual : null);
  const must = new Set([...inZone, ...shared, ...used(r?.usual), ...used(r?.maybe)]);
  const all = [...new Set([...must, ...streetsToAvoid(net, r?.usual ?? null)])];
  const shown = all.slice(0, Math.max(SHOWN, must.size));
  return { all, shown, shared, more: all.length - shown.length };
}
