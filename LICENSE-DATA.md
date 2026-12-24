# Data terms

The [MIT license](LICENSE) covers the code. It does not cover the data below, which keeps its own terms.

| Data | Where it is here | Terms |
|---|---|---|
| Streets, paths and places, © OpenStreetMap contributors | `public/areas/`, `public/houses/`, `public/model/`, `public/city-map.webp`, `public/city.csv`, `data/city.json`, `data/sample-area.json`, `answer-key/inputs/*-paths.json.gz`; the start points and walk lengths in `answer-key/key.json` and `key.csv` come from it | [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Credit OpenStreetMap, and share a changed version of this data under the same license. See https://www.openstreetmap.org/copyright |
| The model pictures, made from OpenStreetMap streets, buildings, trees and fields | `public/model/` | Credit © OpenStreetMap contributors |
| Flood zones: National Flood Hazard Layer, FEMA | `public/areas/`, `public/model/`, `public/city-map.webp`, `public/city.csv`, `data/city.json`, `data/sample-area.json`, `answer-key/inputs/*-zones.json.gz` | US government data. Credit FEMA |
| Public school locations 2024-25: NCES EDGE, US Department of Education | `public/areas/`, `data/`, `answer-key/` | US government data. Credit NCES |
| High-water marks: US Geological Survey, Short-Term Network | totals only, in `data/floods.json` and `data/flood-check.json` | US government data. Credit USGS |

FEMA, NCES, USGS and OpenStreetMap did not review or endorse this project. The flood zones here are copies from the day they were read. For an official answer use [FEMA's Map Service Center](https://msc.fema.gov).
