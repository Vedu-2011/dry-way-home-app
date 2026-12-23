# Key record

Frozen Wed Dec 23 2026, 00:33 PT, before this lane opened or ran the app's route engine.

- key.json SHA-256: `feab40f9e421dee95e3146271f4e325ecce70e03839e61973d81fe3c32998739`
- Every input, the solver and the scorer: `KEY.sha256`. Check with `python check.py`. (`shasum -c` fails here on the 60 path files, which were trimmed for this copy: see README.md.)
- 60 cases, 33 states: 53 settled, 7 unsettled (8, 19, 32, 33, 41, 43, 60; key.csv names the change that flips each one).
- `4_recheck.py` is a second way to the same answers (connected dry land, no shortest path): 53 agree, 0 disagree, 7 are cases it cannot judge. It shares the key's inputs and path rules, so it tests the routing, not the rules or the maps. Its 53 are not the same cases as the 53 settled ones. (Last two sentences added after a review; the key itself is unchanged.)

Notes on the data, none of which change METHOD.md:
- The main OpenStreetMap query server went down partway. The rest came from another public mirror (maps.mail.ru). Four boxes fetched from both were identical.
- Case 46: FEMA's server could not send one very large low-risk shape whole. It was fetched simplified by at most about 0.2 m.
- Case 53: 47% of the box has no FEMA map at all, in one block. It is a real gap, not a seam.
- Case 32: this "across" school had no street across the zone, so it got a plain pick, as METHOD.md says.
