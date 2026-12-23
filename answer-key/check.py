"""Rebuild the answer key from the saved maps, then score the app's saved answers against it. No internet needed.
Usage: python check.py         each main answer, about a minute
       python check.py --all   also the 7 rule changes that decide which cases are settled, several minutes"""
import gzip, hashlib, importlib, json, os, sys
from concurrent.futures import ProcessPoolExecutor
from shapely import wkt
from solve import MAIN, Map, Proj

HERE = os.path.dirname(os.path.abspath(__file__))
here = lambda *p: os.path.join(HERE, *p)
load = lambda *p: json.load(open(here(*p)))
KEY, RERUN = load("key.json"), ("..", "data", "answer-key-rerun")

def solve(k):
    saved = lambda kind: json.load(gzip.open(here("inputs", f"{k['case']:02d}-{kind}.json.gz")))
    z, pr = saved("zones"), Proj(k["school_lat"], k["school_lon"])
    ways = [(w["nodes"], [pr.xy(g["lon"], g["lat"]) for g in w["geometry"]], w["tags"]) for w in saved("paths")["ways"]]
    town, start = Map(ways, wkt.loads(z["wet"]), wkt.loads(z["known"])), pr.xy(k["start_lon"], k["start_lat"])
    got = town.full(start, (0, 0)) if "--all" in sys.argv else town.solve(start, (0, 0), **MAIN)
    return k["case"], [f"{f}: key {k[f]!r}, rebuilt {got[f]!r}" for f in got if got[f] != k[f]]

if __name__ == "__main__":
    wrong = []
    lines = [l.split() for l in open(here("KEY.sha256"))]
    kept = [(h, f) for h, f in lines if not f.endswith("-paths.json.gz")]   # the 60 path files were trimmed for this copy, see README.md
    for h, f in kept:
        if hashlib.sha256(open(here(f), "rb").read()).hexdigest() != h: wrong.append(f"{f} is not the frozen file")
    print(f"{len(kept)} of {len(lines)} frozen files checked against KEY.sha256")
    with ProcessPoolExecutor(3) as ex: rebuilt = list(ex.map(solve, KEY))
    wrong += [f"case {c}: {d}" for c, diff in rebuilt for d in diff]
    print(f"{sum(not d for _, d in rebuilt)} of {len(KEY)} answers rebuilt exactly as in key.json{', with the 7 rule changes' if '--all' in sys.argv else ''}")

    line, settled = importlib.import_module("5_score").line, [k for k in KEY if k["settled"]]
    none = [k["case"] for k in settled if k["answer"].startswith("no dry way")]
    for name, path in (("first run, first try (the blind score)", ("engine-answers.json",)), ("first run, failed ones asked again", ("engine-answers-retry.json",)),
                       ("rerun after fixes, first try (not blind)", (*RERUN, "first-try.json")), ("rerun after fixes, failed ones asked again (not blind)", (*RERUN, "after-retry.json"))):
        app = {r["case"]: r.get("answer") for r in load(*path)}
        false_dry = sum(app[c] == "dry way found" for c in none)
        print(f"{name}: {line(sum(app[k['case']] == k['answer'] for k in settled), len(settled))}; says a way stays out when the key says none: {false_dry} of {len(none)}")
    print("\n".join(["WRONG:", *wrong]) if wrong else "Everything matches.")
    raise SystemExit(bool(wrong))
