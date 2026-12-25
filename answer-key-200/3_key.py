"""Pick the start points and work out the key from the saved maps, with the first test's own code. No internet: a map that wasn't saved makes the walk unsettled."""
import csv, json, os
from concurrent.futures import ProcessPoolExecutor
from common200 import *
def one(s): use(offline); return starts.case(s)
if __name__ == "__main__":
    os.makedirs(os.path.join(BIG, "inputs"), exist_ok=True)
    S = json.load(open(os.path.join(HERE, "sample.json")))["schools"]; rows = []
    with ProcessPoolExecutor(2) as ex:
        for r in ex.map(one, S): rows.append(r); print(r["case"], "settled" if r["settled"] else "unsettled", flush=True)
    json.dump(rows, open(os.path.join(HERE, "key.json"), "w"), indent=1, ensure_ascii=False)
    cols = ["case", "group", "start_pick", "id", "name", "city", "state", "school_lat", "school_lon", "start_lat", "start_lon", "answer", "settled", "flips", "why", "usual_m", "usual_touches_zone", "dry_m", "gap_m", "bridge_decides", "baseline_school_in_zone"]
    with open(os.path.join(HERE, "key.csv"), "w", newline="") as f:
        w = csv.DictWriter(f, cols, extrasaction="ignore"); w.writeheader()
        for r in rows: w.writerow({**r, "flips": "; ".join(f"{k} -> {v}" for k, v in r["flips"].items())})
