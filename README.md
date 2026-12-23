# Dry Way Home

A school can sit outside the flood zone while the walk to it goes straight through one. Pick a school, watch the walk draw, and see where a FEMA high-risk flood zone cuts it. If there is a walk that stays out the whole way, it draws that too. Then leave with a one-page family plan.

![The usual walk stops at the flood zone, and a dry way is drawn around it](docs/screenshots/design/dry-1440.png)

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
| Another way stays out of the zone | The shortest walk goes in, and another mapped walk does not |
| No dry way found | None on the streets in this map |
| Can't tell | The only way round uses a bridge over a zone, or ground FEMA has not mapped |

FEMA's zones leave out most flash and street flooding, so a walk outside the zone can still be under water.

## Results
<!-- walks -->

- Small made-up towns, each simple enough to solve by hand: see `tests/unit` and `data/results.json`.
- How the sample of real walks was drawn, written before any walk was computed: [docs/WALKS-METHOD.md](docs/WALKS-METHOD.md).

## Privacy
The start point, names and phone numbers stay in your browser. The site's security policy blocks requests to anywhere else. The school you search for goes to this site's server, and from there to the public school, flood and street map services.

## Run it
```
npm install
npm run dev        # http://localhost:3150
npm test           # engine tests
npm run build && npm start && npm run e2e
```
No keys are needed.

More: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · [docs/CREDITS.md](docs/CREDITS.md)
