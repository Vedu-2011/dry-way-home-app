# 200 fresh walks: method

Written Fri Dec 25 2026 by Claude Code, committed and pushed before any school was drawn.

The app was fixed after its only blind score (41 of 53 walks at first try, 49 after asking failed map servers again). A score on those walks can't be blind any more. This is a new test on 200 schools the app was never tried on. It is scored once and published whatever it shows.

**App version scored: commit `48cf0d8`**, the live one on Dec 25, 2026. Its own map download and route code, unchanged.

## Same as the first test
Everything in [../answer-key/METHOD.md](../answer-key/METHOD.md) holds unless it is changed below: the question, the three answers, how a school qualifies (a high-risk zone within 800 m, straight line), how a start point is picked, how the answer is worked out, and the 7 rule changes that make a walk unsettled. `solve.py` and the start-point code are loaded from that folder, not copied, so they can't drift.

## What is different
| | First test | This test |
|---|---|---|
| Schools | 60 | 200 |
| Seed, for the shuffle and the start points | 20261228 | 20261225 |
| Most schools in one state | 4 | 6 |
| Schools left out before the shuffle | none | every school used before |
| Failed servers | asked again until they answered | asked again **once** |

- **Left out:** the 60 schools of the first test, the 300 in `data/walks.json`, all 812 in the flood check, the 22 ready-made schools, and any other school whose id is in a file of the scored commit (the city page, examples and browser tests). `excluded.json` has the counts and `1_draw.py` stops if a drawn school is on the list.
- **Not left out:** the 1,854 schools in an unmerged branch that lists schools inside the zone. That list isn't in the scored app, and leaving out only schools inside the zone would tilt the draw.
- A school in a state that already has 6 is skipped without asking FEMA.
- Odd numbers are **plain** starts, even numbers are **across** starts (zone in the way), so 100 of each. An across school with no such street gets a plain pick, stays in the across group, and is counted.
- A kept school is never swapped out. One with no possible start point, or whose maps can't be downloaded, stays in the 200 as unsettled.

## Stopping early
If the downloads aren't finished by **Sat Dec 26 2026, 9:00 PM Pacific**, drawing and downloading stop. The test then uses walks 1 to N in draw order, where N is the last number before the first unfinished one, and says how many.

## Order of work
1. This file and all the scripts are pushed.
2. Draw and download, at most 2 requests at a time, with waits.
3. Work out the key, then check it a second way (`4_recheck.py` from the first test).
4. **Freeze:** the key, the list of inputs and their SHA-256 checksums are pushed before the app or the chatbot sees any of these walks.
5. Run the app once. After that pass has fully ended, ask each failed one again, once.
6. Ask the chatbot once per walk.
7. Score once.

The key is never changed to raise a score. A real mistake in it goes in `ERRATA.md`, and both scores are shown.

## Scoring, fixed now
- **Main score: settled walks where the app's first try gives the same one of three answers**, over all settled walks, with a 95% Wilson interval.
- **A server error is a miss.** The number of errors is also shown apart, for the settled walks and for all.
- Second line: the same walks after failed servers were asked once more. It is only quoted next to the first.
- Plain and across apart, for every row.
- **The worst mistake: the app says a dry way exists and the key says none**, out of the settled walks where the key says none.
- Every walk that has a main-rule answer, settled or not.
- By state: settled walks and matches.

Compared on the same walks, once each, with no edits:
- **School only:** is the school point in the zone? Yes means no dry way, no means dry way found.
- **Always yes:** always say "dry way found".
- **Chatbot:** the prompt in `../answer-key/llm-baseline/PROMPT.md`, unchanged, with the same model (`claude-sonnet-5-6`, high effort), no maps and no tools. An answer that can't be read is a miss. A call that brings back nothing is made again and counted.

For each of the three, the app's first try minus the other on the same settled walks, with a 95% range from resampling the walks 10,000 times (seed 20261225). A range all above zero means the app is ahead, all below zero means it is behind, anything else is too close to call.

## Known before the run
- The first test showed where the app's rules differ from the key's. The key counts a bridge over the zone as wet, and the app says "can't tell". The app leaves out driveways, looks at a smaller map, and has no length limit. The app was not changed to match, so walks that turn on these will be misses here too. `bridge_decides` in the key marks the bridge ones before the app runs.
- I had read the app's code and the first results before writing this file. The program that makes the key was written before that and isn't changed.

## Limits
- AI wrote the app, the key's program and this test. Nobody walked these routes and no expert has reviewed them.
- The app and the key read the same public maps. If a map is wrong, both are wrong.
- Every school has a flood zone within 800 m, and half the starts were picked to have it in the way. **So no score here describes US schools.**
