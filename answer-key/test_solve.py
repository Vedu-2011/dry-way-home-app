"""Small drawn-on-paper maps with known answers. Run: python -m unittest"""
import unittest
from shapely.geometry import box, Polygon
from solve import *
R = {"highway": "residential"}; ALL = box(-3000, -3000, 3000, 3000); NO = Polygon()
def road(*p, tags=R): return ([f"{x},{y}" for x, y in p], list(p), tags)
STRAIGHT = road((0, 0), (100, 0), (500, 0)); LOOP = road((0, 0), (0, 300), (500, 300), (500, 0))
S, T = (500, 0), (0, 0)
def ans(ways, wet, known=ALL, s=S, t=T, **k): return Map(ways, wet, known).solve(s, t, **k)
class T1(unittest.TestCase):
    def test_no_zone(self):
        r = ans([STRAIGHT], NO); self.assertEqual((r["answer"], r["usual_m"], r["dry_m"]), (FOUND, 500, 500))
    def test_cut(self): self.assertEqual(ans([STRAIGHT], box(200, -50, 250, 50))["answer"], NONE)
    def test_detour(self):
        r = ans([STRAIGHT, LOOP], box(200, -50, 250, 50)); self.assertEqual((r["answer"], r["usual_m"], r["dry_m"], r["usual_touches_zone"]), (FOUND, 500, 1100, True))
    def test_detour_over_limit(self): self.assertEqual(ans([STRAIGHT, LOOP], box(200, -50, 250, 50), limit=1000)["answer"], NONE)
    def test_zone_beside_path(self): self.assertEqual(ans([STRAIGHT], box(200, 10, 250, 50))["answer"], FOUND)
    def test_edge_out_5(self): self.assertEqual(ans([STRAIGHT], box(200, 3, 250, 50), edge=5)["answer"], NONE)
    def test_school_in_zone(self):
        r = ans([STRAIGHT, LOOP], box(-20, -20, 20, 20)); self.assertEqual((r["answer"], r["why"]), (NONE, "school point is in the zone"))
    def test_start_in_zone(self): self.assertEqual(ans([STRAIGHT], box(480, -20, 520, 20))["why"], "start is in the zone")
    def test_unmapped(self): self.assertEqual(ans([STRAIGHT], NO, box(-3000, -3000, 300, 3000))["answer"], CANT)
    def test_unmapped_but_known_detour(self):
        k = ALL.difference(box(200, -50, 250, 50)); self.assertEqual(ans([STRAIGHT, LOOP], NO, k)["dry_m"], 1100)
    def test_unmapped_and_cut(self): self.assertEqual(ans([STRAIGHT], box(200, -50, 250, 50), ALL.difference(box(300, -50, 350, 50)))["answer"], NONE)
    def test_disconnected(self): self.assertEqual(ans([road((0, 0), (100, 0)), road((400, 0), (500, 0))], NO)["answer"], CANT)
    def test_crossing_without_shared_node(self):
        a = road((500, 0), (500, 400), (250, 400), (250, -400)); b = road((0, 0), (400, 0)); self.assertEqual(ans([a, b], NO, t=(0, 0))["answer"], CANT)
    def test_school_gap_crosses_zone(self): self.assertEqual(ans([STRAIGHT], box(-5, 40, 5, 60), t=(0, 100))["answer"], NONE)
    def test_any_arrival(self):
        self.assertEqual(ans([road((0, 0), (500, 0))], box(-5, 40, 5, 60), t=(0, 100), arrive="any")["answer"], NONE)
        self.assertEqual(ans([STRAIGHT], box(-5, 40, 5, 60), t=(0, 100), arrive="any")["answer"], FOUND)   # second piece ends 141 m away
        w = road((100, 0), (100, 100)); self.assertEqual(ans([STRAIGHT, w], box(-5, 40, 5, 60), t=(0, 90), arrive="any")["answer"], FOUND)
    def test_too_far_from_school(self): self.assertEqual(ans([STRAIGHT], NO, t=(0, 210))["answer"], CANT)
    def test_same_piece(self): self.assertEqual(ans([road((-900, 0), (900, 0))], NO, s=(300, 0))["usual_m"], 300)
    def test_same_piece_zone_elsewhere(self): self.assertEqual(ans([road((-900, 0), (900, 0))], box(600, -9, 700, 9), s=(300, 0))["answer"], FOUND)
    def test_private_and_motorway(self):
        m = ({**R, "access": "private"}); r = ([*STRAIGHT[0]], STRAIGHT[1], m)
        self.assertEqual(ans([r], NO)["answer"], CANT); self.assertEqual(ans([r], NO, private=True)["answer"], FOUND)
        self.assertFalse(walkable({"highway": "motorway"})); self.assertFalse(walkable({"highway": "trunk"})); self.assertTrue(walkable({"highway": "trunk", "sidewalk": "both"}))
        self.assertTrue(walkable({"highway": "footway", "access": "private", "foot": "yes"})); self.assertFalse(walkable({"highway": "footway", "foot": "no"}))
        self.assertFalse(walkable({"highway": "service", "service": "driveway"}, strict=True))
    def test_bridge(self):
        w = [road((0, 0), (200, 0)), road((200, 0), (260, 0), tags={**R, "bridge": "yes"}), road((260, 0), (500, 0))]
        r = Map(w, box(210, -50, 250, 50), ALL).full(S, T); self.assertEqual((r["answer"], r["bridge_decides"], r["settled"]), (NONE, True, True))
    def test_zone_hole(self):
        p = Proj(40, -90); ring = lambda r: [[-90 + a * r, 40 + b * r] for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1), (-1, -1))]
        f = lambda c, z, t: dict(geometry=dict(type="Polygon", coordinates=c), properties=dict(FLD_ZONE=z, SFHA_TF=t))
        w, k = zones([f([ring(.01), ring(.002)], "AE", "T"), f([ring(.002)], "X", "F")], p)
        self.assertFalse(w.intersects(Point(0, 0))); self.assertTrue(k.covers(Point(0, 0))); self.assertTrue(w.intersects(Point(500, 0)))
        w, k = zones([f([ring(.01)], "D", "F")], p); self.assertTrue(k.is_empty)
    def test_projection(self):
        from pyproj import Geod
        p = Proj(44.9, -93.2); x, y = p.xy(-93.19, 44.91); d = Geod(ellps="WGS84").inv(-93.2, 44.9, -93.19, 44.91)[2]
        self.assertLess(abs(math.hypot(x, y) - d), 1.5)
if __name__ == "__main__": unittest.main()
