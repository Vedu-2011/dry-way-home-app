# Dry Way Home

A school can sit outside the flood zone while the walk to it goes straight through one. Pick a school and see where a FEMA high-risk flood zone cuts the walk. If there is a walk that stays out the whole way, the app draws it. Then leave with a one-page family plan.

Try it: https://dry-way-home.vercel.app

![The usual walk stops at the flood zone, and another way that stays out is drawn](docs/screenshots/design/dry-1440.png)

It is for planning before a flood, never for directions during one. Never walk or drive through flood water. Follow officials.

## What you leave with
- **A family plan** on one printed page: where to meet, a second place, streets with a part in the zone, who to call. It opens later with no internet. English and Spanish.
- **A letter to the school** asking what happens to children who walk when it floods. You send it, not the app.

## How it answers
Plain code, no AI. The same start always gives the same answer.

1. Streets and paths come from OpenStreetMap, flood zones from FEMA, school locations from NCES.
2. Every street is cut where it crosses a zone edge, so each piece is in the zone, out of it, on a bridge over it, or on ground FEMA has not mapped.
3. It finds the shortest walk, then the shortest walk made only of pieces that are out.

| Answer | Meaning |
|---|---|
| The usual walk stays out | The shortest walk never enters a mapped high-risk zone |
| Another way stays out of the zone | The shortest walk goes in, or crosses a bridge or unmapped ground, and another mapped walk does not |
| No way around found | None on the streets in this map |
| Can't tell | The only way round uses a bridge over a zone, or ground FEMA has not mapped |

FEMA maps largely leave out flash floods, and streets outside the zone can still flood. So a walk outside the zone can still be under water.

## Results
From one random street corner near each of 300 random US public schools (seed 20261223, 48 states and DC):

| Question | Result | 95% interval |
|---|---|---|
| Does the shortest walk go through a high-risk zone? | 26 of 256, 10.2% | 7.0 to 14.5% |
| Of those, is there another mapped walk that stays out? | 4 of 26, 15.4% | 6.2 to 33.5% |
| Of those, is the school's own point outside the zone? | 21 of 26, 80.8% | 62.1 to 91.5% |

The other 44: 9 schools have no street corner within a half-mile walk, and 35 walks can't be told. Two route bugs were fixed after the first count. The first moved the count from 25 of 251 to 26 of 256. The second changed none of these counts; [the method](docs/WALKS-METHOD.md) shows both. Rows: `data/walks.json`.

Across the country, 65.7% of the 90,571 public schools on FEMA's digital map have a high-risk zone within 800 m, straight line. Only 2.1% sit in one (`data/national.json`).

After 20 real floods, 1,227 of 9,377 high-water marks (13.1%) were more than 30 meters outside today's high-risk zone (`data/floods.json`). That is not the share of floods FEMA misses. It is why the app never promises a dry walk.

Near schools: in 342 of 787 cases of a school with surveyed flood water within 800 meters, across 13 real floods (43.5%, 20.6 to 60.9%), some of that water was more than 30 meters outside today's high-risk zone. Without Hurricane Ida it is 141 of 526 (26.8%). Crews choose where to survey, so this is not a score for FEMA's map. I then ran the app from one random street corner near each of 300 such schools: 8 had no corner close enough and for 22 it can't tell. Of the 206 walks it calls outside the zone, 11 (5.3%, 3.0 to 9.3%) pass within 30 meters of a surveyed mark; where it finds no way around, it is 2 of 64. So this does not show that staying out of the zone keeps a walk away from flood water (`data/flood-check.json`).

A second program, built for this project without looking at the route code, worked out 60 walks first and could settle 53. The app gave the same answer on 41 at first try (77.4%, 64.5 to 86.5%; 8 of the 12 misses were map-server errors) and on 49 once those were asked again (92.5%, 82.1 to 97.0%). Looking up only the school matched on 31. Both programs use the same maps, and nobody walked these routes. The second program, its answers and the maps it used are in [answer-key](answer-key/README.md).

I fixed the route code after seeing that result, then ran the same walks again on Dec 23. **The second score is not blind.** The first try got worse: 37 of 53 (69.8%, 56.5 to 80.5%), with map servers failing on 15. Asked again, 50 of 53 matched (94.3%, 84.6 to 98.1%). In both runs, on the settled walks, the app never said a way stays out when the key found none (0 of 23). It did on 1 of the 7 walks the key couldn't settle, where the way around is longer than the key's limit. Details: [data/answer-key-rerun](data/answer-key-rerun/README.md).

**A new blind test on 200 other schools**, run once on Dec 25: the app matched on 131 of 173 settled walks at first try (75.7%, 68.8 to 81.5%) and 147 after failed servers were asked once more (85.0%, 78.9 to 89.5%). Looking up only the school matched on 114, and so did a chatbot with no maps. It said a way stays out on 5 of the 59 where the key says none, all ways over the key's 2 mile limit. Half the walks were picked to be hard, so this does not describe US schools. Details: [answer-key-200](answer-key-200/RESULTS.md).

- Small made-up towns, each simple enough to solve by hand: see `tests/unit` and `data/results.json`.
- How the sample of real walks was drawn, written before any walk was computed: [docs/WALKS-METHOD.md](docs/WALKS-METHOD.md).

### For a city: five places to look at first
Around 20 Boulder schools, 466 walks (one corner, one school) cross the zone with no way around I can confirm. If five short pieces of street were outside the zone, 101 of those walks (21.7%) would get one. The first is 26 feet of Martin Drive, for 34 of Creekside Elementary's 40. I set the target (20% and 5 schools) before counting, and it passed narrowly. The other 365 stay as they are. It says where to go and look, not what to build. See `/city`, [the CSV](public/crossings.csv) and [the method](docs/CROSSINGS-METHOD.md).

## Privacy
The start point, names and phone numbers stay in your browser. The site's security policy blocks requests to anywhere else. The school you search for goes to this site's server, and from there to the public school, flood and street map services. The full list is on the site's [privacy page](https://dry-way-home.vercel.app/privacy).

## Run it
You need Node 22.12 or newer (not 23). I ran these steps on Node 25.9.
```
npm install
npm run dev        # http://localhost:3150, press Ctrl+C to stop it before the next steps
npm test           # engine tests
```
Browser tests, one line at a time:
```
npx playwright install chromium
npm run build
npm run e2e
```
`npm run e2e` starts the site by itself on port 3150 and a copy with every outside server blocked on port 3151, to prove the ready-made schools still open. Nothing else should be running on those two ports (set `SITE_PORT` and `OUTAGE_PORT` to move them). The "fetch failed" lines it prints come from that copy and are expected; look for "244 passed" at the end.

No keys are needed.

## License
The code is [MIT](LICENSE). The street, flood and school data are not mine and keep their own terms: [LICENSE-DATA.md](LICENSE-DATA.md).

More: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · [docs/CREDITS.md](docs/CREDITS.md)
