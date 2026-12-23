# Architecture

## The question
The school can be dry while the walk to it is not. Given a school and a start point, does the shortest mapped walk enter a FEMA high-risk zone, and is there another mapped walk that does not?

## Flow
1. The browser asks for a school by name: `GET /api/schools?q=`. The server passes the name to the NCES service.
2. The browser loads the area for that school: a prebuilt file in `public/areas/<id>.json`, or `GET /api/area/<id>`, which builds the same thing live from Overpass and FEMA.
3. Everything after that happens in the browser. The start point, contacts and notes never leave the device. The Content Security Policy only allows requests to this site.

The map is drawn from the area file itself. There is no tile server, so nobody outside sees where the family looked.

## Contracts (`src/lib/types.ts`)
- `School`: id (NCES 12 digits), name, street, city, state, lat, lon.
- dw1 sample (`_data/dryway/out/schools.sample.json`): id, name, city, state, lat, lon, inZone, zoneNear, mapped, checkedAt.
- `Area`: school, half-width in meters, build time, source dates, `nodes`, `edges`, `zones`, `unmapped`, `water`, `places`.
  - Coordinates are meters east and north of the school (flat projection; error is far under a meter at this size).
  - Every edge is already split where it crosses a zone boundary, so each piece has exactly one class: `dry`, `wet`, `bridge` (a mapped bridge above a zone), `unmapped` (FEMA has no determination there).

## Engine (`src/lib/engine`, pure code, no network)
- `geometry.ts`: projection, clipping, point in polygon, splitting a segment at polygon edges.
- `build.ts`: raw OpenStreetMap ways + raw FEMA polygons -> `Area`.
- `route.ts`: Dijkstra, the two searches and the answer.

### How an answer is chosen
| Situation | Answer |
|---|---|
| No mapped path near the start or school, or the paths do not connect | `unknown` |
| The usual (shortest) walk is dry all the way | `usual-dry` |
| It is not, but a walk made only of dry pieces exists | `dry-found` |
| The only way around needs a bridge above a zone, or ground FEMA has not mapped | `unknown` |
| Neither exists | `none` |

A bridge is never counted as dry. The flood map does not say whether the deck stays above the water.
The school or the start sitting in the zone is reported as its own reason.

## Limits built into the wording
- For planning before a flood. Never live directions.
- "None found" means none found inside this map square, on paths OpenStreetMap knows about.
- FEMA zones leave out most street and flash flooding.
