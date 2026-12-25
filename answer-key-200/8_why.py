"""Why the app and the key differ. Runs after the score and changes nothing: the key's own solver again on the saved maps, with one app rule switched on at a time."""
import gzip, json, os, sys
from shapely import wkt
from common200 import *
from solve import *
BIGNUM = 10 ** 9
CLOSED = {"no", "private", "military", "customers", "permit", "delivery", "residents", "employees"}
def load(c):
    j = lambda k: json.load(gzip.open(os.path.join(BIG, "inputs", f"{c:02d}-{k}.json.gz")))
    return j("paths")["ways"], j("zones")
def driveway(t): return t.get("highway") == "service" and t.get("service") in ("driveway", "parking_aisle", "drive-through", "emergency_access") and t.get("foot") not in OK
def closed(t): return t.get("access") in CLOSED and t.get("foot") not in OK
def solve(k, ways, z, half=None, no_drive=False, close=False, **kw):
    pr = Proj(k["school_lat"], k["school_lon"]); W = []
    for w in ways:
        t = w.get("tags", {})
        if no_drive and driveway(t) or close and closed(t): continue
        pts = [pr.xy(g["lon"], g["lat"]) for g in w["geometry"]]; run = []
        for n, p in list(zip(w["nodes"], pts)) + [(None, None)]:
            if p and (half is None or max(abs(p[0]), abs(p[1])) <= half): run.append((n, p))
            else:
                if len(run) > 1: W.append(([a for a, _ in run], [b for _, b in run], t))
                run = []
    r = Map(W, wkt.loads(z["wet"]), wkt.loads(z["known"])).solve(pr.xy(k["start_lon"], k["start_lat"]), (0, 0), **{**MAIN, **kw})
    return f'{r["answer"]}, usual {r["usual_m"]}, dry {r["dry_m"]}, {r["why"]}'
if __name__ == "__main__":
    K = {k["case"]: k for k in json.load(open(os.path.join(HERE, "key.json")))}
    for c in map(int, sys.argv[1].split(",")):
        k = K[c]; ways, z = load(c); print(c, k["name"], k["state"])
        for name, kw in {"key as frozen": {}, "no length limit": dict(limit=BIGNUM), "bridges dry": dict(bridges_dry=True), "bridges dry, no limit": dict(bridges_dry=True, limit=BIGNUM), "app's map size": dict(half=1600, limit=BIGNUM),
                         "no driveways": dict(no_drive=True, limit=BIGNUM), "no driveways, app's map size": dict(no_drive=True, half=1600, limit=BIGNUM), "app's closed list, no driveways, app's map size": dict(close=True, no_drive=True, half=1600, limit=BIGNUM)}.items():
            print(f"   {name}: {solve(k, ways, z, **kw)}", flush=True)
