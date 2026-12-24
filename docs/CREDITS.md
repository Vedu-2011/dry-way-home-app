# Credits

All application code in this repo was written new for this project, starting December 22, 2026. No code was copied from another project.

## Data
- Schools: NCES EDGE, Public School Locations 2024-25 (US Department of Education).
- Flood zones: FEMA National Flood Hazard Layer, layer 28 "Flood Hazard Zones".
- High-water marks: US Geological Survey, Short-Term Network (Flood Event Viewer), 20 floods from 2015 to 2025.
- The national count and the flood comparison were worked out in a separate data project of mine, which is not public. `scripts/national.ts` copies only the totals.
- Streets, paths and public places: OpenStreetMap contributors, ODbL 1.0, read through the Overpass API.

- The model on the front page (`public/model`) is a picture I made from data in this repo and OpenStreetMap, in Blender 5.3, with `scripts/hero`. Streets, water and the zone come from `data/sample-area.json`. Building outlines, trees and fields are © OpenStreetMap contributors, ODbL 1.0, read December 24, 2026 at 08:26 UTC. Roof shapes are made up, and so are heights unless OpenStreetMap has them. The ground is flat in the model. No picture was made by an image AI.
- The three low pictures on the front page (the city, the steps, the last one) are made the same way, with `scripts/hero/air.sh`. They show the streets near Creekside Elementary in Boulder, Bel Aire Park Elementary in Napa and Washington Elementary in Boise. Building outlines, trees and fields are © OpenStreetMap contributors, read in December 2026. The flood zones in them are FEMA's.
- The two family plans on the front page are photos of the site's own printed page (`scripts/plan-picture.mjs`), with made-up names and phone numbers.

- The saved maps in `answer-key/inputs` come from the same OpenStreetMap and FEMA sources.
- Terms for each source: [LICENSE-DATA.md](../LICENSE-DATA.md).

## Libraries
- Next.js, React, Tailwind CSS (MIT). Vitest and tsx (MIT). Playwright (Apache 2.0). axe-core (MPL 2.0). TypeScript (Apache 2.0). The programs in `answer-key/` use Shapely and NumPy (BSD), pyproj (MIT), certifi (MPL 2.0) and Python. `scripts/hero` uses Blender as a Python module (GPL), Shapely and Pillow; none of it ships with the app.
- Fonts: Overpass and Hanken Grotesk (SIL Open Font License), through Fontsource.

## AI use
Claude Code wrote the code (including the Blender script behind the model picture), the second program in `answer-key/`, the tests, the data scripts and the page text from a plan made by Vedhanth and his planning assistant. AI subagents (Claude) reviewed the code and scored drafts as pretend judges; none of them is a person. The app itself calls no AI model.
