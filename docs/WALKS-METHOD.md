# Real walks: how the sample is made

Written before any walk in the sample was computed. Changes after that go under "Changes", with the reason.

## Questions
1. From a random street corner near a random US public school, does the usual (shortest) walk enter a FEMA high-risk zone?
2. When it does, is there a mapped walk that stays out the whole way?

## The schools
- Frame: NCES 2024-25 public schools in the 50 states and DC. Left out: closed, inactive, future, fully virtual, and schools with no status record. The national count uses the same rule.
- Sort by NCES id, shuffle with a seeded generator (seed 20261223), take the first 300. No school is swapped out.

## The walk
- One walk per school, so the walks are independent.
- Candidates: street corners (two streets with different names meet) whose shortest walk to the school is at most a half mile. One is picked with a generator seeded by the school id.
- No such corner: the school has no walk and is counted as such.
- The app's own engine gives the answer. Nothing is changed for the sample.

## Counting
- **Crosses**: the usual walk has a piece in a high-risk zone, and no dry walk is within 5 meters of the same length (the app's own tie rule).
- **Can't tell**: the usual walk touches no zone, but uses a bridge over one or ground FEMA has not mapped. Also any answer with no usual walk.
- **Does not cross**: every other walk.
- Share that cross = crosses / (crosses + does not cross). Can't tell is reported next to it, never counted as dry.
- Of those that cross: dry way found, none found, can't tell. Share = dry way found / all that cross.
- Intervals are 95% Wilson intervals.
- Baseline: how many of the crossing walks go to a school whose own point is outside the zone. A school-only lookup misses those.
- Second look: the same first number using every corner of each school, averaged by school.

## If a download fails
It is tried again on later runs. Any school still missing at the end is listed by id, and the count is shown.

## What this does not say
It is about mapped walks on a flood map, not about water on a street or about where children really walk. Corners are not homes.

## Changes
- Dec 23, 2026, with about 70 of 300 maps downloaded: the "second look" code did not follow the rule above (it put can't-tell corners in the total). Fixed to follow it. No rule changed, and the main count was not touched.
- Dec 23, 2026, after seeing results for 111 schools: one line added to the report, the median extra length of the dry walks, because the only dry walk so far was over six times as long as the usual one. It is a description, not a new rule.
- Dec 23, 2026, after seeing all 300 results: one engine bug was fixed and the sample was run again on the same saved maps. A separate check (not this sample) found it: when a school's nearest paths are a small island of campus footpaths joined to nothing, the app never tried the street behind them. Now, when those paths lead to less than a tenth of the map, every street within 250 meters is tried. Five schools moved from "no corner" to an answer. No other row changed.

| | Before the fix | After |
| --- | --- | --- |
| No corner | 14 | 9 |
| Crosses | 25 of 251, 10.0% (6.8 to 14.3) | 26 of 256, 10.2% (7.0 to 14.5) |
| Dry way found, of those | 4 of 25, 16.0% (6.4 to 34.7) | 4 of 26, 15.4% (6.2 to 33.5) |
- Dec 23, 2026, later the same day: a code review found that a start on one street could cut straight across open ground to another street, which could hide a zone on the first one. Now a start within 5 meters of a street follows that street. The sample was run again: 4 rows changed: 2 in length, and 2 in how many of the school's corners cross. None of the counts above moved. The second look, every corner averaged by school, went from 8.6% to 8.7%.
