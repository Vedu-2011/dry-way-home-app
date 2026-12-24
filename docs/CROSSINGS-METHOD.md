# Which street crossings would open a way around? Plan, written before counting (Dec 24, 2026)

**Question.** In Boulder, some corners have a shortest walk to school that crosses a FEMA high-risk zone, and the app can't confirm another way that stays out. Is there a short list of single street stretches that keeps many of those corners stuck?

**Data.** Only the 29 saved Boulder maps in `public/areas`, the same ones behind `/city`. No new download.

**Words**
- *Stuck walk*: one street corner and one school, where the corner counts as `cross` in `cornerMarks` (the app's own rule). A corner near two schools counts twice.
- *Stretch*: pieces of one street or path with the same name that touch each other and are all in the zone or on a bridge over it. Stretches of the same street seen from several schools are joined into one.
  Unnamed paths count as one stretch per connected unnamed run.
- *Bridge only*: every piece is a mapped bridge over the zone. The flood map doesn't say if the deck stays above the water, so this is a question to answer, not a thing to build.
- *Opened*: with only that stretch counted as outside the zone, the same engine finds a way that stays out, at most 1 mile (1,609 m) long.

**Candidates.** Stretches of at most 150 m (about 500 feet).

**Pick.** Greedy: take the stretch that opens the most stuck walks, keep it open, then look again. Ties go to more schools, then the shorter stretch. Stop at five. Each pick also gets a count alone.

**Target, set now.** The five together open at least 20% of the stuck walks AND reach at least 5 schools.
- Hit: `/city` shows the list as places to go and look at first.
- Missed: the result goes in this file as a miss, and the page says there is no short list, or I pick another improvement.

**Check.** A separate Python program, which does not use the app's route code, reads the saved maps and must agree on every picked stretch (stuck walks opened, by school) within 1 walk.

**What it can't say.** It moves a line on a map. It doesn't know water depth, drains, bridge height, cost or how many children walk. It doesn't say what to build, and an opened way can still flood.

Scored once. Whatever comes out is written below.

---

# Result (Dec 24, 2026, counted once)

**Target hit, narrowly.** The five stretches together open 101 of 466 stuck walks (21.7%, target 20%) near 7 schools (target 5).

| Place | Length | Stuck walks opened | Schools |
|---|---|---|---|
| Martin Drive, by Creekside | 8 m | 34 | Creekside 34 of 40 |
| 19th Street, by Crest View | 100 m | 21 | Crest View |
| Ithaca Drive | 63 m | 17 | Bear Creek 11, Community Montessori 6 |
| 19th Street, further south | 141 m | 15 | Crest View 12, Centennial 3 |
| Gilpin Drive | 142 m | 14 | Boulder Community 7, High Peaks 7 |

Counts are extra: each row adds to the ones above it.

**The check agrees.** `scripts/crossings_check.py` got 466 stuck and 101 opened, with no school different. It uses the same maps, so it tests the code, not the maps.

**What to know**
- Boulder Community and High Peaks share one campus, so Gilpin Drive is 7 real corners counted for two schools. Counting that campus once: 94 of 439 (21.4%) near 6 campuses.
- The other 365 stuck walks (78%) stay stuck. For most corners there is no single short place.
- None of the five is a mapped bridge. 1,375 stretches, 1,050 of at most 150 m, 75 that open any walk alone.
- The 8 m on Martin Drive is where a narrow strip of zone goes over the street. A line on a flood map may not be that exact, so it needs somebody to look.
- OpenStreetMap has Bear Creek in a tunnel (way 104087993, `tunnel=yes`, about 20 m long) that passes under Martin Drive within a few metres of that spot. FEMA's zone goes over the street there. The map can't say whether a big flood stays in the tunnel.
