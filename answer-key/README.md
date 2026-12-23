# The second program and its answer key

A second program, built for this project without looking at the app's route code, worked out 60 real school walks before the app was run on them. It could settle 53. This folder holds that program, its answers, and the maps it used, so you can rebuild the answers yourself.

| 53 settled walks | Same answer |
|---|---|
| App, first try (**the blind score**) | 41, 77.4% |
| App, after asking failed map servers again | 49, 92.5% |
| Looking up only the school | 31, 58.5% |

The app was fixed after that and run on the same walks again. That second score is not blind: [../data/answer-key-rerun](../data/answer-key-rerun/README.md).

## Check it
```
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/python check.py           # rebuild each main answer from the saved maps, then print all four scores
.venv/bin/python check.py --all     # also the 7 rule changes that decide which walks are settled (several minutes)
.venv/bin/python -m unittest        # small maps with known answers
```
`check.py` needs no internet. It ends with an error if a rebuilt answer differs from `key.json`.

## What is here
- `METHOD.md`: the rules, written before the app's route code was opened. `RESULTS.md`: the scores and the cause of every disagreement. `KEY-RECORD.md`: notes on the freeze.
- `key.json`, `key.csv`: the 60 answers. `KEY.sha256`: checksums made when the key was frozen.
- `solve.py`: the program. `1_` to `7_`: drawing the sample, downloading, making the key, a second way to the answers, scoring, running the app, and causes. They are here to read. `1_sample.py` and `6_run_engine.mts` need files that are not here, and `3_starts_and_key.py` downloads today's maps and writes over `inputs/` and `key.json`, so don't run it in this folder. To check the key, run `check.py`.
- `engine-answers.json`, `engine-answers-retry.json`: what the app said on the first run.
- `inputs/`: streets and flood zones around each school.

## What to know before you trust it
- **AI wrote both programs.** Claude Code wrote this one and the app, in separate sessions. Nobody walked these routes, and no expert has reviewed them.
- Both programs read the same public maps. If a map is wrong, both are wrong.
- The key was frozen in a private repo, so the commit id of the key is not in this one. The checksums show the files have not changed since. They can't prove the date to you.
- **One thing was trimmed for this copy.** Street maps carry tags the program never reads, such as shop phone numbers and a landowner's name. The 60 `inputs/*-paths.json.gz` files keep only the 7 tags it does read, so they no longer match their lines in `KEY.sha256`, and `5_score.py` stops at that check. `check.py` scores with the same code and checks the other 66 files.
- "Lane" in the notes means one working session.
- Every start point is a random spot on a street, not a home.
- Half the starts were picked to have the zone in the way, so these percentages do not describe US schools.

The code is under the [MIT license](../LICENSE). The maps keep their own terms: [LICENSE-DATA.md](../LICENSE-DATA.md).
