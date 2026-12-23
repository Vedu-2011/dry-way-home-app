"""Pick start points, save the inputs, work out the key. Usage: 3_starts_and_key.py"""
import csv, importlib, json, random, sys, os
from concurrent.futures import ProcessPoolExecutor
from common import *
from solve import *
fetch = importlib.import_module("2_fetch")
STREETS = {"residential", "living_street", "unclassified", "tertiary"}
os.makedirs(os.path.join(HERE, "inputs"), exist_ok=True)

def dump(path, obj):   # mtime 0 so the same input always has the same checksum
    with open(path, "wb") as raw, gzip.GzipFile(fileobj=raw, mode="wb", mtime=0, filename="") as f: f.write(json.dumps(obj, separators=(",", ":")).encode())

def ways_xy(els, pr):
    return [(w["nodes"], [pr.xy(g["lon"], g["lat"]) for g in w["geometry"]], w.get("tags", {})) for w in els]

def case(s):
    base = {k: s[k] for k in ("case", "group", "id", "name", "city", "state")}
    base["school_lat"], base["school_lon"] = s["lat"], s["lon"]
    try: feats = fetch.fema(s); od = fetch.osm(s)
    except Exception as e: return {**base, "answer": None, "settled": False, "flips": {"input data missing": str(e)[:80]}}
    els = [{"id": w["id"], "nodes": w["nodes"], "geometry": w["geometry"], "tags": w.get("tags", {})} for w in od["elements"] if w["type"] == "way"]
    dump(os.path.join(HERE, "inputs", f'{s["case"]:02d}-paths.json.gz'), dict(osm_base=od["osm3s"]["timestamp_osm_base"], ways=els))
    pr = Proj(s["lat"], s["lon"]); wet, known = zones(feats, pr)
    dump(os.path.join(HERE, "inputs", f'{s["case"]:02d}-zones.json.gz'), dict(note="metres east/north of the school point, clipped to the box", wet=wet.wkt, known=known.wkt))
    def cands(lo, hi, need):
        out = []
        for w in sorted(els, key=lambda w: w["id"]):
            t = w["tags"]
            if t.get("highway") not in STREETS or not walkable(t) or len(w["geometry"]) < 2: continue
            ln = LineString([pr.xy(g["lon"], g["lat"]) for g in w["geometry"]])
            for k in range(int(ln.length // 20) + 1):
                p = ln.interpolate(10 + 20 * k) if 10 + 20 * k <= ln.length else ln.interpolate(ln.length / 2)
                d = math.hypot(p.x, p.y)
                if lo <= d <= hi and (not need or (not wet.intersects(p) and wet.intersects(LineString([p, (0, 0)])))): out.append((p.x, p.y))
        return out
    how = s["group"]; c = []
    for need in ([True, False] if how == "across" else [False]):
        for hi in (800, 1600):
            c = cands(300, hi, need)
            if c: break
        if c: how = "across" if need else ("plain" if s["group"] == "plain" else "across wanted, none existed, plain pick"); break
    if not c: return {**base, "answer": None, "settled": False, "flips": {"no start point": "no street 300 to 1600 m away"}}
    lat, lon = pr.ll(*random.Random(f'{SEED}-{s["id"]}').choice(c)); start = pr.xy(lon, lat)
    r = Map(ways_xy(els, pr), wet, known).full(start, (0, 0))
    return {**base, "start_lat": lat, "start_lon": lon, "start_pick": how, "start_straight_m": round(math.hypot(*start)), "candidates": len(c),
            "baseline_school_in_zone": wet.intersects(Point(0, 0)), "school_point_mapped": known.covers(Point(0, 0)), **r}

if __name__ == "__main__":
    S = json.load(open(os.path.join(HERE, "sample.json")))["schools"]
    if len(sys.argv) > 1: S = [s for s in S if s["case"] in map(int, sys.argv[1].split(","))]
    with ProcessPoolExecutor(4) as ex: rows = list(ex.map(case, S))
    out = "key" if len(sys.argv) == 1 else "cache/partial"
    json.dump(rows, open(os.path.join(HERE, out + ".json"), "w"), indent=1, ensure_ascii=False)
    cols = ["case", "group", "start_pick", "id", "name", "city", "state", "school_lat", "school_lon", "start_lat", "start_lon", "answer", "settled", "flips", "why", "usual_m", "usual_touches_zone", "dry_m", "gap_m", "bridge_decides", "baseline_school_in_zone"]
    with open(os.path.join(HERE, out + ".csv"), "w", newline="") as f:
        w = csv.DictWriter(f, cols, extrasaction="ignore"); w.writeheader()
        for r in rows: w.writerow({**r, "flips": "; ".join(f"{k} -> {v}" for k, v in r["flips"].items())})
    for r in rows: print(r["case"], r["group"][:6], r["state"], r["name"][:26], "|", r["answer"], "| settled" if r["settled"] else f'| UNSETTLED {r["flips"]}', "|", r.get("usual_m"), r.get("dry_m"), r.get("usual_touches_zone"), "base", r.get("baseline_school_in_zone"), "br" if r.get("bridge_decides") else "", r.get("why"))
