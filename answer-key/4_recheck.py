"""Second way to every answer, from the saved inputs only: cut the walkable lines with the flood shape, then ask if start and school are in one connected dry piece (union-find, no shortest path).
Checks 'found' (must connect), and 'every walk touches the zone' (must not connect). Usage: 4_recheck.py"""
import gzip, json, os
from concurrent.futures import ProcessPoolExecutor
from shapely import wkt, STRtree, prepare
from shapely.geometry import LineString, Point
from solve import Proj, walkable, FOUND, NONE
HERE = os.path.dirname(os.path.abspath(__file__)); L = lambda c, k: json.load(gzip.open(os.path.join(HERE, "inputs", f"{c:02d}-{k}.json.gz")))
def one(r):
    if r["answer"] not in (FOUND, NONE): return r["case"], "skip", r["why"]
    if "over the limit" in r["why"] or "in the zone" in r["why"]: return r["case"], "skip", r["why"]
    z = L(r["case"], "zones"); wet, known = wkt.loads(z["wet"]), wkt.loads(z["known"]); prepare(wet); prepare(known)
    pr = Proj(r["school_lat"], r["school_lon"]); par = {}
    def find(a):
        par.setdefault(a, a)
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    segs, every = [], []; full = {}
    for w in L(r["case"], "paths")["ways"]:
        if not walkable(w["tags"]): continue
        p = [pr.xy(g["lon"], g["lat"]) for g in w["geometry"]]; n = w["nodes"]
        for a, b, x, y in zip(n, n[1:], p, p[1:]):
            if a == b: continue
            ln = LineString([x, y]); every.append((a, b, ln)); full.setdefault(a, set()).add(b); full.setdefault(b, set()).add(a)
            if not wet.intersects(ln) and known.covers(ln): par[find(a)] = find(b)
    tree = STRtree([e[2] for e in every]); s = Point(pr.xy(r["start_lon"], r["start_lat"])); t = Point(0, 0)
    a0, b0, l0 = every[int(tree.nearest(s))]
    seen, st = {a0}, [a0]
    while st:
        for b in full[st.pop()]:
            if b not in seen: seen.add(b); st.append(b)
    ends = [e for e in every if e[0] in seen and e[2].distance(t) <= 200]; e = min(ends, key=lambda e: e[2].distance(t))
    def dry_ends(edge, q):      # nodes of this piece reachable from the foot of q without getting wet
        d = edge[2].project(q); f = edge[2].interpolate(d); out = []
        for n, c in ((edge[0], edge[2].coords[0]), (edge[1], edge[2].coords[-1])):
            g = LineString([f, c])
            if not wet.intersects(g) and known.covers(g): out.append(find(n))
        return out
    gap = LineString([e[2].interpolate(e[2].project(t)), t])
    conn = not wet.intersects(gap) and known.covers(gap) and bool(set(dry_ends((a0, b0, l0), s)) & set(dry_ends(e, t)))
    return r["case"], "agree" if conn == (r["answer"] == FOUND) else "DISAGREE", r["answer"]
if __name__ == "__main__":
    k = json.load(open(os.path.join(HERE, "key.json")))
    with ProcessPoolExecutor(3) as ex: res = list(ex.map(one, k))
    print({v: sum(x[1] == v for x in res) for v in ("agree", "DISAGREE", "skip")}); [print(x) for x in res if x[1] != "agree"]
