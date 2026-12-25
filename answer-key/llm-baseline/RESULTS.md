# Results: a plain chatbot on the same 60 walks
Run and scored once on Dec 25, 2026 (Pacific time), after [PLAN.md](PLAN.md), [the prompt](PROMPT.md) and the scripts were pushed in commit `25c8042`. All 60 calls came back the first time and every answer could be read. The raw replies are in [`replies/walks/`](replies/walks/) and every scored answer is in [`answers.json`](answers.json).

**The chatbot matched the answer key on 31 of 53 walks. The app matched 41 on its first try and 49 after asking failed map servers again. Checking only whether the school is in the zone also matched 31.**

**The chatbot had no maps, so this shows what a plain question gets you, not what a chatbot with map tools could do.**

It is `claude-sonnet-5-6` with high effort, asked once per walk in a fresh session, with no tools and no web. It got the school's name, town and map point, the start's map point, and what the three answers mean.

The answer key is a second program that works out each walk from public maps. A walk is "settled" when the key's answer stays the same after its rules are changed a little. The 95% range shows how far off a score could be by luck with this few walks.

## Main score: the 53 settled walks

| | Same answer as the key | 95% range |
|---|---|---|
| App, first try | **41 of 53** (77.4%) | 64.5% to 86.5% |
| App, after asking again | **49 of 53** (92.5%) | 82.1% to 97.0% |
| Is the school in the zone? | **31 of 53** (58.5%) | 45.1% to 70.7% |
| Always say "dry way found" | **28 of 53** (52.8%) | 39.7% to 65.6% |
| Chatbot | **31 of 53** (58.5%) | 45.1% to 70.7% |

- **App's first try minus the chatbot: 18.9 points ahead, 95% range 1.9 to 35.8.** Both matched on 24 walks, only the app on 17, only the chatbot on 7.
- **App after asking again minus the chatbot: 34.0 points ahead, 18.9 to 49.1.** Both matched on 28, only the app on 21, only the chatbot on 3.
- The chatbot against "is the school in the zone?" and against always saying "dry way found": both too close to call.
- The first try is the app's score that was fixed in advance, so quote the second one only next to it.
- On the app's first try, 7 walks were matched only by the chatbot. On 4 of them (15, 21, 25 and 59) the app got a map-server error. The other 3 (30, 54 and 58) turn on a bridge over the zone. The key counts that as wet, the app says "can't tell", and the chatbot worked it out by itself.

## The worst mistake
Saying a dry way exists on the 23 settled walks where the key says there is none:

| | Said a dry way exists | 95% range |
|---|---|---|
| App, first try | 0 of 23 (4 of the 23 were server errors, with no answer) | 0.0% to 14.3% |
| App, after asking again | 0 of 23 | 0.0% to 14.3% |
| Is the school in the zone? | 20 of 23 | 67.9% to 95.5% |
| Chatbot | **18 of 23** | 58.1% to 90.3% |

The chatbot said "dry way found" on 46 of the 53 walks, "no dry way" on 5 and "can't tell" on 2. All 5 of its "no dry way" answers matched the key. Neither "can't tell" did.

In fairness to it, the prompt told it to pick the most likely answer, and not to say "can't tell" just because it was unsure. The app can say "can't tell", and did on 4 of these 23. The chatbot's replies often say they are estimates, and 54 of the 60 name FEMA's own map site.

## Where the difference comes from

| Settled walks | App, first try | App, after asking again | School in the zone? | Always "dry way found" | Chatbot |
|---|---|---|---|---|---|
| Any start (26) | 22 | 26 | 24 | 22 | 21 |
| Start picked with a zone in the way (27) | 19 | 23 | 7 | 6 | 10 |

**From ordinary starts the app's first try does about as well as the chatbot, 22 against 21.** The simple school check did better than both there, with 24. All 4 of the app's misses on those 26 were map-server errors. Nearly all of the first-try difference is on walks picked to have a flood zone in the way.

On all 60 walks, settled or not: app 45 and then 54, school in the zone 35, always "dry way found" 32, chatbot 35.

## Time
Half of the chatbot's replies took 5.4 seconds or less, and the slowest took 17.9. That includes sending the question to Anthropic's computers and getting the reply back. The app's route math is timed apart in [docs/SPEED.md](../../docs/SPEED.md) and doesn't include downloading the map, so the two times can't be compared.

## What this doesn't show
- The app and the key read the same public maps, and the chatbot had none. That helps the app match the key.
- One chatbot, one prompt, one effort setting and one try. Another prompt or model could do better or worse.
- The chatbot wasn't told that the key counts a bridge over the zone as wet, how streets are joined or how big the map is. It still allowed for the bridge rule on walks 6, 30, 54 and 58.
- Claude Code adds its own text to every question: the date, the folder's name, the kind of computer and the account's email address. I couldn't turn that off. None of the 60 replies uses it.
- About half the starts were picked to have a zone in the way, so none of these scores describes US schools.
- The key is a second program, not the truth. AI wrote it, the app and this test. Nobody walked these routes.
- 53 walks give wide ranges.

## Check it again
`python3 answer-key/llm-baseline/score.py` reads the saved replies and prints every score, range and time here. The walk numbers, the server errors and the 54 replies that name FEMA's site were counted apart, from the saved files. A second reviewer, also AI, recounted all of it from the raw replies with its own script and got the same numbers. Its output is in [`score-output.txt`](score-output.txt). It doesn't ask the chatbot anything.
