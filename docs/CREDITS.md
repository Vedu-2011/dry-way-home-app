# Credits

All application code in this repo was written new for this project, starting December 22, 2026. No code was copied from another project.

## Data
- Schools: NCES EDGE, Public School Locations 2024-25 (US Department of Education).
- Flood zones: FEMA National Flood Hazard Layer, layer 28 "Flood Hazard Zones".
- High-water marks: US Geological Survey, Short-Term Network (Flood Event Viewer), 20 floods from 2015 to 2025.
- The national count and the flood comparison were worked out in a separate data project of mine, which is not public. `scripts/national.ts` copies only the totals.
- Streets, paths and public places: OpenStreetMap contributors, ODbL 1.0, read through the Overpass API.

- The saved maps in `answer-key/inputs` come from the same OpenStreetMap and FEMA sources.
- Terms for each source: [LICENSE-DATA.md](../LICENSE-DATA.md).

## Libraries
- Next.js, React, Tailwind CSS (MIT). Vitest and tsx (MIT). Playwright (Apache 2.0). axe-core (MPL 2.0). TypeScript (Apache 2.0). The programs in `answer-key/` use Shapely and NumPy (BSD), pyproj (MIT), certifi (MPL 2.0) and Python.
- Fonts: Gabarito and Hanken Grotesk (SIL Open Font License), through Fontsource.

## AI use
Claude Code wrote the code, the second program in `answer-key/`, the tests, the data scripts and the page text from a plan made by Vedhanth and his planning assistant. AI subagents (Claude) reviewed the code and scored drafts as pretend judges; none of them is a person. The app itself calls no AI model.
