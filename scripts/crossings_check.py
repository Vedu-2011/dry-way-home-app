"""Checks data/crossings.json without the app's route code. Rules come from docs/ARCHITECTURE.md.
   python3 scripts/crossings_check.py      (standard library only)
Works out zones again from the saved polygons, so a wrong class in the saved streets would show too."""
import heapq, json, math
from concurrent.futures import ProcessPoolExecutor

R = json.load(open("data/crossings.json"))
HALF_MILE, MILE, TIE = 804.672, 1609.344, 5

def d(a, b): return math.hypot(a[0] - b[0], a[1] - b[1])
def foot(p, a, b):
    vx, vy = b[0] - a[0], b[1] - a[1]
    t = max(0, min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / ((vx * vx + vy * vy) or 1)))
    return (a[0] + t * vx, a[1] + t * vy)
def hits(a, b, c, e):
    s = lambda p, q, r: (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])
    return s(a, b, c) * s(a, b, e) <= 0 and s(c, e, a) * s(c, e, b) <= 0

class Map:
    def __init__(self, sid):
        self.a = json.load(open(f"public/areas/{sid}.json"))
        self.boxes = [(min(p[0] for r in z for p in r), min(p[1] for r in z for p in r), max(p[0] for r in z for p in r), max(p[1] for r in z for p in r), z) for z in self.a["zones"]]
        self.nodes = [tuple(p) for p in self.a["nodes"]]
        self.edges = self.a["edges"]
    def wet(self, p):
        for x0, y0, x1, y1, z in self.boxes:
            if not (x0 <= p[0] <= x1 and y0 <= p[1] <= y1): continue
            inside = False
            for r in z:
                for i in range(len(r)):
                    (ax, ay), (bx, by) = r[i - 1], r[i]
                    if (ay > p[1]) != (by > p[1]) and p[0] < (bx - ax) * (p[1] - ay) / (by - ay) + ax: inside = not inside
            if inside: return True
        return False
    def near_school(self, wide):
        a, lines = self.a, []
        for l in a["waterLines"] + a["barriers"] + [r + r[:1] for r in a["waterAreas"]]: lines += list(zip(l, l[1:]))
        best = {}
        for i, (m, n, _, w) in enumerate(self.edges):
            q = foot((0, 0), self.nodes[m], self.nodes[n]); k = d((0, 0), q)
            if k <= 250 and (w not in best or k < best[w][0]) and not any(hits((0, 0), q, c, e) for c, e in lines): best[w] = (k, i, q)
        found = sorted(best.values())
        return found if wide else [f for f in found if f[0] <= found[0][0] + 60][:8]
    def walk(self, dry_only, open_edges, wide):
        """Distance and "enters a zone" from the school to every corner."""
        links = {}
        def link(p, q, c, k, off): links.setdefault(p, []).append((q, c, k, off)); links.setdefault(q, []).append((p, c, k, off))
        cls = lambda i: 0 if i in open_edges else self.edges[i][2]
        for i, (m, n, _, _) in enumerate(self.edges): link(m, n, cls(i), d(self.nodes[m], self.nodes[n]), 1)
        for j, (k, i, q) in enumerate(self.near_school(wide)):
            steps = max(1, int(k))
            c = 1 if any(self.wet((q[0] * s / steps, q[1] * s / steps)) for s in range(steps + 1)) else 0
            link("school", ("q", j), c, k, 3)
            for n in self.edges[i][:2]: link(("q", j), n, cls(i), d(q, self.nodes[n]), 1)
        cost, length, inzone, done, heap, tick = {"school": 0}, {"school": 0}, {"school": False}, set(), [(0, 0, "school")], 0
        while heap:
            c, _, n = heapq.heappop(heap)
            if n in done: continue
            done.add(n)
            for q, k, l, off in links.get(n, []):
                if dry_only and k: continue
                if c + l * off < cost.get(q, 1e18):
                    cost[q], length[q], inzone[q] = c + l * off, length[n] + l, inzone[n] or k == 1
                    tick += 1; heapq.heappush(heap, (cost[q], tick, q))
        return cost, length, inzone

def school(sid):
    m = Map(sid)
    wide = len(m.walk(False, set(), False)[1]) < len(m.nodes) * 0.1
    cost, length, zone = m.walk(False, set(), wide)
    dcost, dlen, _ = m.walk(True, set(), wide)
    names = {}
    for a, b, _, w in m.edges:
        way = m.a["ways"][w]
        if way["name"] and way["kind"] == "street":
            for n in (a, b): names.setdefault(n, set()).add(way["name"])
    corners = [n for n, s in names.items() if len(s) > 1 and length.get(n, 1e18) <= HALF_MILE]
    stuck = {n for n in corners if zone[n] and not dcost.get(n, 1e18) <= cost[n] + TIE and n not in dlen}
    out, opened, had = [], set(), set()
    for p in R["picks"]:
        mine = [e for s, e in p["edges"] if s == sid]
        for e in mine:
            a, b, _, w = m.edges[e]
            mid = tuple((m.nodes[a][k] + m.nodes[b][k]) / 2 for k in (0, 1))
            assert m.a["ways"][w]["name"] == p["name"] and m.wet(mid), (sid, e, "is not a piece of this street in a zone")
        opened |= set(mine)
        _, l, _ = m.walk(True, opened, wide)
        now = {n for n in stuck if l.get(n, 1e18) <= MILE}
        out.append(len(now - had)); had = now
    return sid, len(stuck), out

if __name__ == "__main__":
    city = {s["id"]: s for s in json.load(open("data/city.json"))["schools"]}
    with ProcessPoolExecutor(3) as pool: got = list(pool.map(school, city))
    bad = 0
    for sid, stuck, out in got:
        app = [next((s["walks"] for s in p["schools"] if s["id"] == sid), 0) for p in R["picks"]]
        ok = abs(stuck - city[sid]["cross"]) <= 1 and all(abs(x - y) <= 1 for x, y in zip(app, out))
        bad += not ok
        if any(app) or any(out) or not ok: print("ok " if ok else "BAD", city[sid]["name"][:40].ljust(40), "stuck", city[sid]["cross"], stuck, "opened: app", app, "check", out)
    print("stuck walks: app", R["stuck"], "check", sum(g[1] for g in got), "| opened: app", R["opened"], "check", sum(sum(g[2]) for g in got), "| schools that differ:", bad)
