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
- School check list (`schools.sample.json`, made by the separate Python checker, not in this repo): id, name, city, state, lat, lon, inZone, zoneNear, mapped, checkedAt.
- `Area`: school, half-width in meters, build time, source dates, `nodes`, `edges`, `zones`, `covered` (where FEMA has a determination), `barriers` (freeways and tracks), `waterLines`, `waterAreas`, `places`. `version` is 2; files from an older version must be rebuilt.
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

The usual walk is always the shortest one, even when a dry walk is just as short, so the wet part is never hidden.
A zone counts as high-risk when FEMA flags it or when its letter starts with A or V. Ground counts as low-risk only when FEMA says so outright; an empty flag is "not mapped".
From the start to the nearest street the line is straight. It may not cross mapped water, freeways or tracks. Fords and locked gates stop a walk.
- A start within 5 meters of a street is on it and follows it. It never cuts across to another street.
- If the paths nearest the school or the start join nothing (footpaths inside a campus), every street within the limit is tried, not only those close to the nearest path.
A meeting place is offered only if its whole outline is outside every zone (25 meters clear when it is a single point), and never the school itself.
- The plan fills in a place only if it is indoors and its own shortest walk stays outside the zone the whole way (`src/lib/engine/plan.ts`). A way around does not count, because a child will take the short way. If there is none, the space stays empty and the page says so.
- A place a person picks is never hidden, but if its shortest walk goes into the zone the plan says how many feet, on screen, on paper and in the shared text. A bridge, unmapped ground and a written-in place each get their own words.
- The plan lists every street a drawn walk uses that has a part in the zone anywhere on the map, even if the walk uses only a part outside it.
- `npx tsx scripts/plan-table.ts` compares the old rule and this one on the 50 ready-made schools. Results: `docs/checks/plan-table.json`.

A bridge is never counted as dry. The flood map does not say whether the deck stays above the water.
The school or the start sitting in the zone is reported as its own reason.

## Limits built into the wording
- For planning before a flood. Never live directions.
- "None found" means none found inside this map square, on paths OpenStreetMap knows about.
- FEMA maps largely leave out flash floods, and streets outside the zone can still flood.

## Pages
- `/`: the headline and one button. `data/sample-area.json` ships inside the page, so nothing loads after the tap. The headline number is worked out from that file. Below the first screen, `Below.tsx` shows the national number once. It covers a smaller square, so a start tapped here opens `/school/[id]`, where the map is full size.
- `/school/[id]`: the same stage for any school. `/plan/[id]`: one printed page. `/letter/[id]`: a letter to copy or open in a mail app.
- `/method`: numbers come only from files in `data/` (`results.json`, `walks.json`, `national.json`, `floods.json`, `flood-check.json`).

## Files made by scripts
- `npx tsx scripts/city.ts`: the Boulder list (`data/city.json`, `public/city.csv`) and an area file for each of its schools. Every number comes from `src/lib/engine`.
- `npx tsx scripts/crossings.ts`: the five places on `/city` (`data/crossings.json`, `public/crossings.csv`), counted with `src/lib/engine`. `python3 scripts/crossings_check.py` counts them again without the app's code. Plan, target and result: `docs/CROSSINGS-METHOD.md`.
- `npx tsx scripts/crossings-map.ts`: the picture of the first place (`public/crossing.webp`, `data/crossing-map.json`).
- `npx tsx scripts/houses.ts`: building outlines for drawing only (`public/houses`). No answer reads them.
- `npx tsx scripts/city-map.ts`: the picture on `/city` (`public/city-map.webp`) and where each school's mark goes.
- `npx tsx scripts/build-areas.ts`: prebuilt schools in `public/areas` (safe to rerun: raw downloads are kept in `.cache/raw`, so only missing ones are fetched).
- `npx vitest run --reporter=json --outputFile=.cache/vitest.json && npx tsx scripts/results.ts`: `data/results.json`.
- `npx tsx scripts/national.ts`: `data/national.json`, `data/floods.json` and `data/flood-check.json`, copied from my separate data project (not public) with its sums checked. This one, `scripts/results.ts` and `scripts/walks.ts` read that project's files from the folder named in `DRYWAY_DATA`.
- `node scripts/screenshots.mjs`: `docs/screenshots/design`.

## Live data
- FEMA: three tries. After the first, shapes may be simplified by about a meter, because some coasts are too heavy to send whole.
- Streets: overpass-api.de, then two public backups. The next one is asked only when the last one fails or takes over 6 seconds.
- School search looks for every typed word first, then for one word with a slip in it (half of the word must match, then each result is checked here), then drops words. It always says when it loosened the search. The typo look leaves 4.5 seconds for the last step, and an answer with a failed look in it is not cached.
- When nothing matched and one of the looks failed, search says it could not finish, never "no school matched".
- If the federal school list is down, search says so and offers the ready-made schools. They are found by the name on file or the name on the page ("ALCOTT EL" or "Alcott Elementary"), and it says so when none match.
- `tests/e2e/blocked.spec.ts` runs a second copy of the site on port 3151 that can reach no outside server (`block-maps.mjs`). Ready-made schools must work there.
- A source error is always an error on screen, never "no zones here".
