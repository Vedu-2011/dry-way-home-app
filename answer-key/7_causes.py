"""Why the two differ: re-solve cases with the app's narrower choices, one at a time, using our own solver and saved inputs. Changes nothing in the key. Usage: 7_causes.py 4 19"""
import gzip, json, os, sys
from shapely import wkt
from solve import *
HERE = os.path.dirname(os.path.abspath(__file__)); L = lambda c, k: json.load(gzip.open(os.path.join(HERE, "inputs", f"{c:02d}-{k}.json.gz")))
key = {r["case"]: r for r in json.load(open(os.path.join(HERE, "key.json")))}
for c in map(int, sys.argv[1:]):
    r = key[c]; pr = Proj(r["school_lat"], r["school_lon"]); z = L(c, "zones"); W = L(c, "paths")["ways"]; wet, known = wkt.loads(z["wet"]), wkt.loads(z["known"])
    def go(name, keep=lambda t: True, half=9e9):
        ways = []
        for w in W:
            if not keep(w["tags"]): continue
            p = [pr.xy(g["lon"], g["lat"]) for g in w["geometry"]]; run_n, run_p = [], []
            for n, q in [*zip(w["nodes"], p), (None, (9e10, 0))]:
                if max(abs(q[0]), abs(q[1])) <= half: run_n.append(n); run_p.append(q)
                else:
                    if len(run_n) > 1: ways.append((run_n, run_p, w["tags"]))
                    run_n, run_p = [], []
        a = Map(ways, wet, known).solve(pr.xy(r["start_lon"], r["start_lat"]), (0, 0)); print(c, f"{name:42s}", a["answer"], a["usual_m"], a["dry_m"], a["why"])
    go("as in the key"); go("map only 1600 m each way", half=1600)
    svc = lambda t: t.get("service") not in ("driveway", "parking_aisle", "drive-through", "emergency_access")
    go("no driveways or aisles", svc); go("access=customers/permit/... closed", lambda t: t.get("access") not in ("customers", "permit", "delivery", "residents", "employees", "military"))
    go("all three", lambda t: svc(t) and t.get("access") not in ("customers", "permit", "delivery", "residents", "employees", "military"), 1600)
