"""Check the key from the saved maps. No internet. Usage: 4_check_key.py second   the first test's second method (connected dry land, no shortest path)
       4_check_key.py freeze   write KEY.sha256   |   4_check_key.py rebuild   checksums, then every answer and all 7 rule changes again"""
import gzip, hashlib, json, os, sys
from concurrent.futures import ProcessPoolExecutor
from common200 import *
from shapely import wkt
from solve import Map, Proj
KEY = json.load(open(os.path.join(HERE, "key.json"))); SHA = os.path.join(HERE, "KEY.sha256")
where = lambda f: os.path.join(BIG if f.startswith("inputs/") else HERE, f)
sha = lambda f: hashlib.sha256(open(where(f), "rb").read()).hexdigest()

def rebuild(k):
    if k["answer"] is None: return k["case"], []
    saved = lambda kind: json.load(gzip.open(where(f"inputs/{k['case']:02d}-{kind}.json.gz")))
    z, pr = saved("zones"), Proj(k["school_lat"], k["school_lon"])
    ways = [(w["nodes"], [pr.xy(g["lon"], g["lat"]) for g in w["geometry"]], w["tags"]) for w in saved("paths")["ways"]]
    got = Map(ways, wkt.loads(z["wet"]), wkt.loads(z["known"])).full(pr.xy(k["start_lon"], k["start_lat"]), (0, 0))
    return k["case"], [f"{f}: key {k[f]!r}, rebuilt {got[f]!r}" for f in got if got[f] != k[f]]

if __name__ == "__main__":
    what = sys.argv[1]
    if what == "freeze":
        files = ["key.json", "key.csv", "sample.json", "excluded.json", *sorted("inputs/" + f for f in os.listdir(os.path.join(BIG, "inputs")))]
        code = ["../answer-key/" + f for f in ("solve.py", "2_fetch.py", "3_starts_and_key.py", "4_recheck.py", "5_score.py", "common.py")]
        open(SHA, "w").write("".join(f"{sha(f)}  {f}\n" for f in files + code)); print(len(files + code), "files in KEY.sha256")
    elif what == "second":
        with ProcessPoolExecutor(2) as ex: res = list(ex.map(recheck.one, KEY))
        print({v: sum(x[1] == v for x in res) for v in ("agree", "DISAGREE", "skip")}); [print(*x) for x in res if x[1] != "agree"]
    elif what == "rebuild":
        lines = [l.split() for l in open(SHA)]; wrong = [f"{f} is not the frozen file" for h, f in lines if sha(f) != h]
        print(len(lines) - len(wrong), "of", len(lines), "frozen files match KEY.sha256")
        with ProcessPoolExecutor(2) as ex: res = list(ex.map(rebuild, KEY))
        wrong += [f"case {c}: {d}" for c, diff in res for d in diff]
        print(sum(not d for _, d in res), "of", len(KEY), "answers rebuilt the same, with the 7 rule changes"); print("\n".join(wrong) or "Everything matches."); raise SystemExit(bool(wrong))
