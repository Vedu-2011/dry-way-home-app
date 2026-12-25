# Speed

**Route math on this Mac, not the map download.** Measured Dec 25, 2026 with the app code in commit `48cf0d8`.

Once a map is loaded, half of the answers took 4.7 thousandths of a second or less.

| 22 ready-made schools, 50 timed runs each | Median | 95% took at most | Slowest |
|---|---|---|---|
| Prepare the map and answer (1,100 runs) | **4.7 ms** | 28.3 ms | 140.2 ms |
| The same, run again | 4.5 ms | 24.4 ms | 116.0 ms |

An ms is a thousandth of a second.

- **What is timed:** `prepare()` plus `answer()` in `src/lib/engine/route.ts`, from the example start the app picks for each school.
- **What is not:** downloading a map, reading the file, picking the start, or drawing the page. For a school that isn't ready-made, waiting for the free map servers takes far longer than the math. I didn't time that here.
- **How:** one process, one school after another, 5 warm-up rounds that don't count and then 50 that do. No internet.
- **The computer:** Mac mini, Apple M1, 8 cores, 16 GB, Node 25.9.0. It was busy with other work: the load was about 56 at the start of the first run and 46 at the start of the second, on 8 cores. The slow end is probably that. A quiet computer should be faster.
- **Size of the maps:** 533 to 23,026 street pieces, 7,292 in the middle. The slowest school by median was A.D. Henderson in Florida (28.6 ms), which has 15,878 pieces and 394 flood zone shapes.
- **Not a phone.** The app does this math on the visitor's own device. I haven't timed a phone, and a first answer there has no warm-up, so expect it to be slower.

## Running cost
There are no paid services ([RELEASE.md](RELEASE.md), "Paid services: none") and no AI bill for each answer.

## Run it again
```
npx tsx docs/speed.mts docs/speed.json
```
It takes about 10 seconds. The numbers above, with each school on its own, are in [speed.json](speed.json) and [speed-again.json](speed-again.json).
