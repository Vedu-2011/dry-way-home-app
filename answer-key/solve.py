"""Answer-key solver. Planar metres around the school; shapely for shapes, own Dijkstra. Not based on the app."""
import heapq, math
from shapely import STRtree, prepare
from shapely.geometry import LineString, Point, Polygon, shape, box as sbox
from shapely.ops import unary_union, substring
from shapely.validation import make_valid

FOUND, NONE, CANT = "dry way found", "no dry way found on this map", "can't tell"
HALF = 2000
SKIP = {"motorway", "motorway_link", "construction", "proposed", "raceway", "abandoned", "razed", "planned", "platform", "bus_guideway",
        "escape", "busway", "corridor", "elevator", "rest_area", "services", "via_ferrata", "no", "disused", "demolished", "removed", "historic"}
OK = {"yes", "designated", "permissive", "official"}
MAIN = dict(edge=0, arrive="nearest", private=False, strict=False, limit=3200)
VARIANTS = {"zone edge out 5 m": dict(edge=5), "zone edge in 5 m": dict(edge=-5), "any arrival point within 150 m": dict(arrive="any"),
            "private ways allowed": dict(private=True), "no tracks, driveways or aisles": dict(strict=True), "limit 2400 m": dict(limit=2400), "limit 4000 m": dict(limit=4000)}

class Proj:
    def __init__(s, lat, lon):
        p = math.radians(lat); s.lat, s.lon = lat, lon
        s.ky = 111132.92 - 559.82 * math.cos(2 * p) + 1.175 * math.cos(4 * p)
        s.kx = 111412.84 * math.cos(p) - 93.5 * math.cos(3 * p)
    def xy(s, lon, lat): return ((lon - s.lon) * s.kx, (lat - s.lat) * s.ky)
    def ll(s, x, y): return (round(s.lat + y / s.ky, 7), round(s.lon + x / s.kx, 7))

def polys(g):
    if g.is_empty: return g
    if g.geom_type in ("Polygon", "MultiPolygon"): return g
    return unary_union([p for p in getattr(g, "geoms", []) if p.geom_type in ("Polygon", "MultiPolygon")])

def zones(features, proj):
    """(high-risk area, area FEMA has mapped with a usable answer), clipped to the box."""
    clip = sbox(-HALF - 50, -HALF - 50, HALF + 50, HALF + 50); wet, known = [], []
    for f in features:
        if not f.get("geometry"): continue
        def t(r): return [proj.xy(c[0], c[1]) for c in r]
        g = f["geometry"]; parts = [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]
        shp = unary_union([polys(make_valid(Polygon(t(p[0]), [t(h) for h in p[1:]]))) for p in parts if len(p[0]) >= 4])
        shp = polys(shp.intersection(clip))
        if shp.is_empty: continue
        p = f["properties"]; z = (p.get("FLD_ZONE") or "").strip().upper()
        if p.get("SFHA_TF") == "T": wet.append(shp); known.append(shp)
        elif z and z not in ("D", "AREA NOT INCLUDED", "OPEN WATER") and p.get("SFHA_TF") == "F": known.append(shp)
    return unary_union(wet), unary_union(known).buffer(0.05)   # 5 cm closes hairline seams between neighbours

def walkable(t, private=False, strict=False):
    h = t.get("highway"); foot = t.get("foot"); acc = t.get("access")
    if not h or h in SKIP or t.get("area") == "yes" and h not in ("pedestrian", "footway"): return False
    if foot in ("no", "use_sidepath"): return False
    if h in ("trunk", "trunk_link") and foot not in OK and t.get("sidewalk") not in ("both", "left", "right", "yes"): return False
    if not private and foot not in OK and acc in ("no", "private") : return False
    if not private and foot == "private": return False
    if strict and (h == "track" or h == "service" and t.get("service") in ("driveway", "parking_aisle", "drive-through")): return False
    return True

class Map:
    def __init__(s, ways, wet, known):
        """ways: [(node ids, xy list, tags)]"""
        s.ways, s.wet, s.known = ways, wet, known
        s.pos = {}; s.edges = []
        for ids, pts, tags in ways:
            for i, p in zip(ids, pts): s.pos[i] = p
            for a, b in zip(ids, ids[1:]):
                if a != b: s.edges.append((a, b, tags))
        s.lines = [LineString([s.pos[a], s.pos[b]]) for a, b, _ in s.edges]
        s.tree = STRtree(s.lines); s.cache = {}
        if not known.is_empty: prepare(s.known)
    def wetset(s, edge):
        if edge not in s.cache:
            w = s.wet.buffer(edge) if edge and not s.wet.is_empty else s.wet
            s.cache[edge] = (w, set(s.tree.query(w, predicate="intersects").tolist()) if not w.is_empty else set())
        return s.cache[edge]
    def state(s, line, w):
        if not w.is_empty and w.intersects(line): return 2          # wet
        return 0 if not s.known.is_empty and s.known.covers(line) else 1   # dry / not mapped

    def solve(s, start, school, edge=0, arrive="nearest", private=False, strict=False, limit=3200, bridges_dry=False):
        w, wetidx = s.wetset(edge); start = Point(start); school = Point(school)
        use = [i for i, (_, _, t) in enumerate(s.edges) if walkable(t, private, strict)]
        out = dict(answer=None, usual_m=None, usual_touches_zone=None, dry_m=None, why="")
        if not use: out.update(answer=CANT, why="no paths on the map"); return out
        useset = set(use); adj = {}
        def add(a, b, l, st): adj.setdefault(a, []).append((b, l, st)); adj.setdefault(b, []).append((a, l, st))
        def st_of(i):
            if i in wetidx and not (bridges_dry and s.edges[i][2].get("bridge") not in (None, "no")): return 2
            if i in wetidx: return 0
            return s.state(s.lines[i], w)
        # start: nearest walkable street piece
        si = min((i for i in s.tree.query(start.buffer(60)).tolist() if i in useset), key=lambda i: s.lines[i].distance(start), default=None)
        if si is None or s.lines[si].distance(start) > 50: out.update(answer=CANT, why="start is not on a usable street"); return out
        states = {i: st_of(i) for i in use}
        for i in use:
            a, b, _ = s.edges[i]; add(a, b, s.lines[i].length, states[i])
        def attach(name, i, d):
            ln = s.lines[i]; a, b, t = s.edges[i]
            bd = bridges_dry and t.get("bridge") not in (None, "no")
            for n, q in ((a, substring(ln, 0, d)), (b, substring(ln, d, ln.length))):
                add(name, n, q.length, 0 if bd and w.intersects(q) else s.state(q, w))
        ds = s.lines[si].project(start); attach("S", si, ds)
        def reach():
            seen, st = {"S"}, ["S"]
            while st:
                for b, _, _ in adj.get(st.pop(), []):
                    if b not in seen: seen.add(b); st.append(b)
            return seen
        comp = reach(); R = 200 if arrive == "nearest" else 150; ends = []
        for i in s.tree.query(school.buffer(R)).tolist():
            if i in useset and s.edges[i][0] in comp and s.lines[i].distance(school) <= R:
                ends.append((s.lines[i].distance(school), i))
        ends.sort()
        if not ends: out.update(answer=CANT, why="streets do not connect the start to within 200 m of the school point"); return out
        if arrive == "nearest": ends = ends[:1]
        for k, (gap, i) in enumerate(ends):
            ln = s.lines[i]; d = ln.project(school); name = f"E{k}"; attach(name, i, d)
            q = ln.interpolate(d); add(name, "T", gap, s.state(LineString([q, school]) if gap > 0.01 else school, w))
            if i == si: seg = substring(ln, min(ds, d), max(ds, d)); add("S", name, seg.length, s.state(seg, w))
        def run(allowed):
            dist = {"S": 0}; prev = {}; h = [(0, 0, "S")]; c = 0
            while h:
                d, _, a = heapq.heappop(h)
                if d > dist[a]: continue
                if a == "T": break
                for b, l, st in adj.get(a, []):
                    if st in allowed and d + l < dist.get(b, 1e18):
                        dist[b] = d + l; prev[b] = (a, st); c += 1; heapq.heappush(h, (d + l, c, b))
            if "T" not in dist: return None, None
            sts = set(); n = "T"
            while n != "S": n, st = prev[n]; sts.add(st)
            return dist["T"], sts
        usual, sts = run((0, 1, 2)); dry, _ = run((0,)); maybe, _ = run((0, 1))
        r = lambda v: None if v is None else round(v)
        out.update(usual_m=r(usual), usual_touches_zone=2 in sts, dry_m=r(dry), gap_m=round(ends[0][0]))
        if dry is not None and dry <= limit: out["answer"] = FOUND
        elif maybe is not None and maybe <= limit: out.update(answer=CANT, why="the only zone-free walks cross land FEMA has not mapped")
        else:
            out["answer"] = NONE
            out["why"] = ("school point is in the zone" if s.state(school, w) == 2 else "start is in the zone" if s.state(start, w) == 2 else
                          f"dry walk is {round(dry)} m, over the limit" if dry is not None else "every walk touches the zone")
        return out

    def full(s, start, school):
        main = s.solve(start, school, **MAIN); flips = {}
        for name, ch in VARIANTS.items():
            a = s.solve(start, school, **{**MAIN, **ch})["answer"]
            if a != main["answer"]: flips[name] = a
        main["bridge_decides"] = s.solve(start, school, **MAIN, bridges_dry=True)["answer"] != main["answer"]
        main["flips"] = flips; main["settled"] = not flips
        return main
