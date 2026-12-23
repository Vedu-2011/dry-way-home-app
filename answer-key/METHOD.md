# Answer key: method

Written Wed Dec 23 2026, before the app's route engine, its docs folder or its results were opened by this lane.
What this lane had read: the project plan (three possible answers, "shortest walk, where it enters a flood zone, search for a dry one"), the data README, and the names of the app's commits.
This is **a separate check made by our own code**. Nobody walked these routes and no expert has reviewed them.

## Question for each case

From this start point to this school, is there a walk that stays out of FEMA's high-risk zone the whole way?

| Answer | Meaning |
| --- | --- |
| **dry way found** | A walk of 3,200 m (about 2 miles) or less exists on mapped paths. Every piece of it is on land FEMA has mapped and is outside the high-risk zone. |
| **no dry way found on this map** | The start and school connect, but every walk within the limit touches a high-risk zone. Includes a start or school inside the zone. |
| **can't tell** | The maps cannot answer: the only zone-free walks cross land FEMA has not mapped, or the streets do not connect the start to within 200 m of the school point. |

"Dry way found" never means safe. High-risk zone = FEMA `SFHA_TF = 'T'`. Not mapped = no FEMA polygon, zone D, "area not included", or open water.

## The 60 schools

1. Frame: NCES 2024-25 public school points (joined to the NCES admin table), 50 states + DC. Drop closed, inactive, future and fully virtual schools.
2. Sort by NCES id, shuffle with Python `random.Random(20261228)`.
3. Go down the list. Ask FEMA whether a high-risk zone is within 800 m, straight line. Keep if yes. At most 4 schools per state, so at least 15 states.
4. Stop at 60. A kept school is never swapped out, whatever happens later.

The FEMA question is asked again here; the data lane's results are not used.

## The start point

Candidates: every 20 m along OpenStreetMap streets tagged residential, living_street, unclassified or tertiary, 300 to 800 m from the school in a straight line. If there are none, 300 to 1,600 m. One is picked with `random.Random("20261228-<school id>")`. No house or address is used.

- **Plain** (1st, 3rd, 5th… kept school): any candidate.
- **Across** (2nd, 4th, 6th…): only candidates outside the zone whose straight line to the school crosses it. These are the hard ones. If there are none, use a plain pick and record it.

So the 60 are chosen partly to be hard. Their percentages do **not** describe US schools.

## Working out the answer

- Map: 2,000 m each way from the school. A longer way round outside that box is not seen.
- Paths: OpenStreetMap `highway` ways, joined only where they share a node. Left out: motorways, trunk roads (unless tagged for walking), things not built, and ways closed to walkers or private.
- The start is on its street. The school end is the nearest point of the connected network, plus the straight gap to the school point. The gap counts as part of the walk.
- A piece of path that touches the zone at all is wet. **Bridges count as wet**: the flood map does not say how high a bridge is. Where that rule alone decides the answer, `bridge_decides` is true.
- Shortest path by length (Dijkstra).

## When a case is unsettled

The answer is worked out again under these changes, one at a time. If any gives a different answer, the case is **unsettled** and the change is named.

1. Zone edge moved out 5 m. 2. Zone edge moved in 5 m.
3. Any network point within 150 m of the school point counts as arriving, not only the nearest.
4. Private ways allowed. 5. Farm tracks, driveways and parking aisles left out.
6. Limit 2,400 m. 7. Limit 4,000 m.

A case with missing input data is also unsettled. "Can't tell" is an answer about the maps; "unsettled" is our doubt about our own answer.

## Scoring, fixed in advance

- Main score: settled cases where the app gives the same one of three answers, over all settled cases, with a 95% Wilson interval. An error or no reply from the app counts as a miss.
- Also: all 60 using the main-rule answers; plain and across groups apart; and the count of the worst mistake, **app says dry way found, key says none**.
- Baseline: "is the school point itself in the zone?" Yes = no dry way; no = dry way found. Same cases, same interval.
- The key is committed with a SHA-256 checksum before the engine runs. It is never changed to raise the score. A real key error is logged in `ERRATA.md` with the reason, and both scores are shown.
