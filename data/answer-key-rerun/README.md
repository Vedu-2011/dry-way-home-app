# The 53-walk check, run again on Dec 23, 2026

**This is not a blind score.** I fixed the app after seeing its first results on these same walks. The blind score is the first one: 41 of 53 at first try, 49 after asking again.

| 53 settled walks | First run (blind) | This run (not blind) |
|---|---|---|
| Same answer, first try | 41 (77.4%) | 37 (69.8%, 56.5 to 80.5%), **worse** |
| Misses that were map-server errors | 8 of 12 | 15 of 16 |
| Same answer after asking failed servers again | 49 (92.5%) | 50 (94.3%, 84.6 to 98.1%) |
| Says there is a way out of the zone when the key says none | 0 of 23 | 0 of 23 |

- Same key, not changed: `KEY.sha256` was checked before scoring. App code: commit e4acc06. No engine or map-loading code has changed since.
- Fixed before running: the main score is the first try, and a server error is a miss.
- The three misses left (cases 30, 54, 58) are walks where a bridge makes the app say it can't tell and the key says no way.
- Of the 7 unsettled walks, the app says there is a way out on one (case 8), as before. It is 3,586 m in the app and 3,602 m in the key, across the key's length limit.
- The asking-again pass started while the first pass was on its last few walks. That may have caused the first-try error on case 58, which is a miss either way. I did not run any first try again.
- Files: the answers (`first-try.json`, `after-retry.json`) and what the scorer printed (`score-*.txt`).
