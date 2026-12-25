/** Half the width of the map square around a school, meters. */
export const HALF = 1600;
/** Only this many public places are kept on a map, the nearest ones. The most any of 42 real schools has nearby is 251. */
export const MOST_PLACES = 400;

/** Meters east and north of the school. */
export type Pt = [number, number];
export type Ring = Pt[];
/** One flood-map feature: outer rings and holes together, read with the even-odd rule. */
export type Poly = Ring[];

export interface School {
  id: string;
  name: string;
  street?: string;
  city: string;
  state: string;
  lat: number;
  lon: number;
}

export const DRY = 0;
export const WET = 1;
/** A mapped bridge above a zone. The flood map does not say if the deck stays above water. */
export const BRIDGE = 2;
/** FEMA has no determination here. */
export const UNMAPPED = 3;
export type Cls = 0 | 1 | 2 | 3;

export type WayKind = "street" | "path" | "service";
export interface Way {
  name: string | null;
  kind: WayKind;
}
/** node a, node b, class, index into ways */
export type Edge = [number, number, Cls, number];

export type PlaceKind = "library" | "community_centre" | "fire_station" | "place_of_worship" | "school" | "park" | "townhall";
export interface Place {
  name: string;
  kind: PlaceKind;
  at: Pt;
}

export interface Area {
  version: 2;
  school: School;
  /** half the width of the map square, meters */
  half: number;
  builtAt: string;
  osmDate: string | null;
  nodes: Pt[];
  edges: Edge[];
  ways: Way[];
  /** FEMA high-risk zones (every A and V zone, and anything flagged SFHA), clipped to the square */
  zones: Poly[];
  /** Where FEMA has a determination. Anywhere else is "not mapped", even when no street goes there. */
  covered: Poly[];
  /** Freeways and train tracks. Nobody may cut straight across one to reach a street. */
  barriers: Pt[][];
  waterLines: Pt[][];
  waterAreas: Ring[];
  /** Public places whose whole outline is outside the zones. The school itself is left out. */
  places: Place[];
}

export interface Piece {
  cls: Cls;
  pts: Pt[];
  length: number;
  name: string | null;
  /** A straight line between the start or school and the nearest street. No path is mapped there. */
  off?: boolean;
}
export interface Route {
  pieces: Piece[];
  length: number;
  wetLength: number;
  /** Where the walk first enters a zone, and how far along that is. */
  cut: { at: Pt; along: number } | null;
}

export type AnswerKind = "usual-dry" | "dry-found" | "none" | "unknown";
export type Reason =
  | "school-in-zone"
  | "start-in-zone"
  | "bridge"
  | "unmapped"
  | "bridge-and-unmapped"
  | "no-path-near-start"
  | "no-path-near-school"
  | "not-connected"
  | "outside-map";
export interface Answer {
  kind: AnswerKind;
  reason: Reason | null;
  usual: Route | null;
  dry: Route | null;
  /** For `unknown`: the way round that might work, if the bridge or unmapped ground turns out fine. */
  maybe: Route | null;
}
