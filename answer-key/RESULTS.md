# Results: the app against our separate answer key

Run Wed Dec 23 2026, after the key was frozen (commit `9abc0f8`, checksums in `KEY.sha256`). App engine: a read-only copy of commit `1c7a3fe`, using its own live map fetch.
This is **a separate check made by our own code**. Nobody walked these routes and no expert has reviewed them.

## Score

| | App, first try | App, after asking again | Plain baseline: "is the school in the zone?" |
| --- | --- | --- | --- |
| **53 settled cases (main score)** | **41 of 53, 77.4%** (64.5% to 86.5%) | 49 of 53, 92.5% (82.1% to 97.0%) | 31 of 53, 58.5% (45.1% to 70.7%) |
| Plain start points (26) | 22, 84.6% (66.5% to 93.8%) | 26, 100% (87.1% to 100%) | 24, 92.3% (75.9% to 97.9%) |
| Zone in the way (27) | 19, 70.4% (51.5% to 84.1%) | 23, 85.2% (67.5% to 94.1%) | 7, 25.9% (13.2% to 44.7%) |
| All 60, main-rule answers | 45, 75.0% (62.8% to 84.2%) | 54, 90.0% (79.9% to 95.3%) | 35, 58.3% (45.7% to 69.9%) |

Brackets are 95% Wilson intervals. The first column is the main score: METHOD.md said, before the run, that an error counts as a miss.
On 9 of the 60 first tries (8 of them settled cases) the street-map server refused or dropped the request. We were asking for 60 schools in a row while another job used the same servers, so that is not a measure of how often a family would see an error.
The second column asks those 9 again until they answer (case 44 took more than one). It was not the score fixed in advance, so quote it only together with the first one.

**The worst mistake, "app says dry way found, key says none": 0 of 23 settled "none" cases after asking again (95% interval 0% to 14.3%).** On the first try it was 0 of the 19 it answered (0% to 16.8%); 4 were server errors. The baseline makes this mistake on 20 of the 23.
There is one among the unsettled cases (8): a 3.6 km dry walk, which is over the key's 3.2 km limit. The app has no limit.

## Every disagreement (after asking again)

| Case | Key | App | Cause |
| --- | --- | --- | --- |
| 4, Wolcott High, CT | no dry way | can't tell | **App bug, two rules together.** The app drops driveways, and here a driveway 33 m away is the school's link to the street (the key used it). What is left nearest is a small island of campus footpaths (80 to 93 m) joined to nothing. The app only looks 60 m past its nearest path, so it never tries the street 152 m away. |
| 30, Union Street, VT | no dry way | can't tell | Rule difference: bridges. The key counts a bridge over the zone as wet; the app says it can't tell. The key had marked this case `bridge_decides` in advance. |
| 54, Riverview Middle, WI | no dry way | can't tell | Same bridge rule, marked in advance. |
| 58, Bronx Debate Academy, NY | no dry way | can't tell | Same bridge rule, marked in advance. |
| 8, Hyde El, TX (unsettled) | no dry way | dry way found | Distance limit: the dry walk is about 3,600 m in both. Key stops at 3,200 m, app has no limit. |
| 19, North Allegheny HS, PA (unsettled) | dry way found | can't tell | The app leaves out driveways, and its map is 1,600 m each way, not 2,000. Without driveways the start and school do not connect inside it. |

First-try errors, all later answered in agreement with the key: 14, 15, 21, 25, 26, 28, 44, 59, 60.

No error in the key was found, so there is no ERRATA.md. The key was not changed.

## What this does and does not show

- It shows the app's route logic mostly agrees with a second program written without seeing it. When it differs on a settled case, it differs toward "can't tell".
- Both use the same public maps (FEMA zones, OpenStreetMap). If a map is wrong, both are wrong. This says nothing about real floods.
- Half the start points were picked to have the zone in the way, so these percentages do not describe US schools.
- Where both found a dry way (31 cases), the lengths can differ: the app was more than 5% off the key's length in 14, usually shorter, because it may leave the street up to 60 m further out and cut to the school pin.
- `4_recheck.py` got the key's answer a second way (connected dry land, no shortest path) in all 53 cases it could judge. Those are not the same 53 as the settled ones, and it shares the key's inputs and path rules, so it can catch a routing mistake but not a wrong rule or a wrong map.

## Safe wording for the write-up

"A second program, written without looking at the app's route code, worked out 60 school walks before the app was run on them. It could settle 53. On those, the app gave the same answer on 41 at first try (77.4%, 95% interval 64.5% to 86.5%); 8 of the 12 misses were map-server errors. Once those were asked again it matched on 49 (92.5%, 82.1% to 97.0%). Where the second program found no dry way (23 of the 53), the app never said there was one after the retries (0 of 23, 95% interval up to 14.3%). It did so once among the 7 unsettled walks, where the dry way is 3.6 km, longer than the check's limit. Just checking whether the school is in the flood zone matched on 31 of 53 (58.5%)."

## Run it again

See [README.md](README.md).
