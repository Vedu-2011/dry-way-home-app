"""Draws the scale model of the sample neighborhood that sits under the walk.

Real: streets, zones and water (data/sample-area.json), building outlines, trees and fields (OpenStreetMap).
Not real: roof shapes, and heights unless OpenStreetMap has them. The model is flat; it is not a terrain map.

The camera is orthographic and tilted, and the picture is stretched back by 1/cos(tilt). So the ground is a true
plan (x east, y north, in meters) that the app can draw on, and only things with height lean up.

usage: python -I render.py area.json osm.json out.png wet|dry x0 y0 x1 y1 pixels_per_meter samples [aerial.json]
With aerial.json (from ways.ts plus a camera) it is a photo from low in the air, with the walks laid on the streets.
"""
import bpy, json, math, shapely, sys
from mathutils import Vector
from shapely.geometry import Polygon, LineString, Point, box
from shapely.ops import unary_union
from shapely.affinity import translate

A, O, OUT, MODE = sys.argv[1:5]
X0, Y0, X1, Y1, PPM = map(float, sys.argv[5:10])
SAMPLES = int(sys.argv[10])
AIR = json.load(open(sys.argv[11])) if len(sys.argv) > 11 else None
TILT = math.radians(38)
area, osm = json.load(open(A)), json.load(open(O))
R = 6371008.8
K = math.pi / 180
la0, lo0 = area["school"]["lat"], area["school"]["lon"]
kx, ky = R * K * math.cos(la0 * K), R * K
xy = lambda g: ((g["lon"] - lo0) * kx, (g["lat"] - la0) * ky)

bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene

def rgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c] + [1]

def mat(name, color, rough=0.8, grain=0.0, scale=0.6, sheen=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    b = n["Principled BSDF"]
    b.inputs["Base Color"].default_value = rgb(color)
    b.inputs["Roughness"].default_value = rough
    if grain:
        t = n.new("ShaderNodeTexNoise"); t.inputs["Scale"].default_value = scale; t.inputs["Detail"].default_value = 6
        g = n.new("ShaderNodeNewGeometry"); l.new(g.outputs["Position"], t.inputs["Vector"])
        u = n.new("ShaderNodeBump"); u.inputs["Strength"].default_value = grain; u.inputs["Distance"].default_value = 0.5
        l.new(t.outputs["Fac"], u.inputs["Height"]); l.new(u.outputs["Normal"], b.inputs["Normal"])
    return m

def polys(g):
    if g.is_empty: return []
    if g.geom_type == "Polygon": return [g]
    return [p for p in getattr(g, "geoms", []) if p.geom_type == "Polygon"]

def slab(name, g, z0, z1, m, bevel=0.0):
    """Flat shapes with thickness and a soft edge."""
    c = bpy.data.curves.new(name, "CURVE")
    c.dimensions, c.fill_mode = "2D", "BOTH"
    c.extrude, c.bevel_depth, c.bevel_resolution = max(0.001, (z1 - z0) / 2 - bevel), bevel, 2
    c.offset = -bevel
    for p in polys(g):
        for r in [p.exterior, *p.interiors]:
            pts = list(r.coords)[:-1]
            if len(pts) < 3: continue
            s = c.splines.new("POLY"); s.points.add(len(pts) - 1); s.use_cyclic_u = True
            for i, q in enumerate(pts): s.points[i].co = (q[0], q[1], 0, 1)
    c.materials.append(m)
    o = bpy.data.objects.new(name, c); o.location.z = (z0 + z1) / 2
    S.collection.objects.link(o)
    return o

def board(name, g, z0, z1, m):
    """The same with sharp edges, for the big shapes full of holes. Triangles come from shapely, which never flips a hole."""
    v, f = [], []
    for p in polys(g):
        for t in polys(shapely.constrained_delaunay_triangles(p)):
            c = list(shapely.geometry.polygon.orient(t).exterior.coords)[:3]
            f.append((len(v), len(v) + 1, len(v) + 2)); v += [(x, y, z1) for x, y in c]
        for r in [p.exterior, *p.interiors]:
            c = list(r.coords)
            for a, b in zip(c, c[1:]):
                n = len(v); f.append((n, n + 1, n + 2, n + 3)); v += [(*a, z0), (*b, z0), (*b, z1), (*a, z1)]
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); me.materials.append(m)
    o = bpy.data.objects.new(name, me); S.collection.objects.link(o)
    return o

# ---- shapes ----
from shapely.validation import make_valid
frame = box(X0 - 60, Y0 - 60, X1 + 60, Y1 + 60)
def evenodd(rings):
    g = Polygon()
    for r in rings:
        if len(r) >= 3: g = g.symmetric_difference(make_valid(Polygon(r)))
    return g
zones = unary_union([evenodd(p) for p in area["zones"]]).buffer(1.2).buffer(-1.2).simplify(0.4).intersection(frame)
W = {"street": 5.2, "service": 2.2, "path": 1.5}
lanes = {k: [] for k in W}
for a, b, _, w in area["edges"]:
    lanes[area["ways"][w]["kind"]].append(LineString([area["nodes"][a], area["nodes"][b]]))
roads = {k: unary_union([l.buffer(W[k], quad_segs=4) for l in v]).intersection(frame).simplify(0.25) for k, v in lanes.items()}
street = roads["street"]
small = unary_union([roads["service"], roads["path"]]).difference(street)

GROUND, STREET, CLAY = mat("ground", "#E9BE78", 0.95, 0.35, 0.35), mat("street", "#FFF6E4", 0.9), mat("clay", "#F6E6CB", 0.8)
# Roof colors are made up, like the roof shapes. No red or green: those two are the walk.
ROOFS = [mat("roof%d" % i, c, 0.85) for i, c in enumerate(("#FFF6E6", "#F3DDB6", "#D9B27C", "#B98A5A", "#94755C", "#CFC4B4"))]
BED, BEDST = mat("bed", "#5FA9A6", 0.9, 0.3), mat("bedstreet", "#A8D6CE", 0.9)
LAWN, TREE, SCHOOL = mat("lawn", "#B4C06B", 0.95, 0.5, 0.5), mat("tree", "#3F7F54", 0.9, 0.6, 1.2), mat("school", "#E8920C", 0.6)
if MODE == "dry":
    BED, BEDST = mat("bed", "#E2BE82", 0.95, 0.35), mat("bedstreet", "#F8E8C8", 0.9)
def mottle(m, a, b, scale):
    """Two tones in slow patches, so open ground is not one flat color."""
    n, l = m.node_tree.nodes, m.node_tree.links
    t = n.new("ShaderNodeTexNoise"); t.inputs["Scale"].default_value = scale; t.inputs["Detail"].default_value = 7
    g = n.new("ShaderNodeNewGeometry"); c = n.new("ShaderNodeValToRGB")
    c.color_ramp.elements[0].position, c.color_ramp.elements[1].position = 0.38, 0.64
    c.color_ramp.elements[0].color, c.color_ramp.elements[1].color = rgb(a), rgb(b)
    l.new(g.outputs["Position"], t.inputs["Vector"]); l.new(t.outputs["Fac"], c.inputs["Fac"]); l.new(c.outputs["Color"], n["Principled BSDF"].inputs["Base Color"])
mottle(GROUND, "#E3B46E", "#F0CB8C", 0.012)
mottle(LAWN, "#93AE55", "#BCC673", 0.03)
D = 5.0  # how deep the zone is cut into the board
board("ground", (box(-3500, -1200, 2500, 4000) if AIR else frame).difference(zones), -9, 0, GROUND)  # past the map there is only bare ground
board("bed", frame, -14, -D, BED)
for n, g, h in (("street", street, 0.55), ("small", small, 0.4)):
    board(n, g.difference(zones.buffer(0.3)), -1, h, STREET)
    board(n + "w", g.intersection(zones), -D - 1, -D + 0.5, BEDST)

fields, trees, houses = [], [], []
for e in osm["elements"]:
    t = e.get("tags", {})
    if e["type"] == "node" and t.get("natural") == "tree": trees.append(xy(e))
    if e["type"] == "way" and "geometry" in e and len(e["geometry"]) > 3:
        p = make_valid(Polygon([xy(g) for g in e["geometry"]]))
        if "building" in t: houses.append((p, t))
        elif t.get("leisure") in ("park", "pitch", "dog_park"): fields.append(p)
    if e["type"] == "relation" and "building" in t:
        out = [xy(g) for m in e["members"] if m.get("role") == "outer" for g in m.get("geometry", [])]
        if len(out) > 3: houses.append((make_valid(Polygon(out)), t))
board("lawn", unary_union(fields).intersection(frame).difference(unary_union([zones.buffer(0.5), street, small])), -1, 0.18, LAWN)

vs, fs, ms = [], [], []
def face(pts, m):
    fs.append(tuple(range(len(vs), len(vs) + len(pts)))); vs.extend(pts); ms.append(m)
flat = {}
PICK = (0, 1, 0, 2, 1, 3, 0, 5, 2, 1, 0, 4)
for p, t in houses:
    p = max(polys(p), key=lambda q: q.area, default=None)
    if p is None or p.area < 9 or not frame.contains(p.centroid): continue
    kind = t["building"]
    try: h = float(t["height"].split()[0])
    except Exception:
        try: h = float(t["building:levels"]) * 3.2
        except Exception: h = {"shed": 2.6, "garage": 3, "garages": 3, "carport": 3, "roof": 3.5, "house": 4.2}.get(kind, 6.5)
    z = -D if zones.contains(p.centroid) else 0
    school = p.distance(Point(0, 0)) < 45 and p.area > 900
    rect = p.minimum_rotated_rectangle
    if not school and h < 8 and p.area < 700 and p.area / rect.area > 0.62:
        q = p.simplify(0.4)
        flat.setdefault((z, h, "house"), []).append(q)
        c = list(rect.buffer(0.5, join_style=2).exterior.coords)[:4]
        if math.dist(c[0], c[1]) < math.dist(c[1], c[2]): c = c[1:] + c[:1]
        a, b, d, e = c
        up = min(3.2, math.dist(b, d) * 0.32)
        m1 = ((b[0] + d[0]) / 2, (b[1] + d[1]) / 2, z + h + up); m0 = ((a[0] + e[0]) / 2, (a[1] + e[1]) / 2, z + h + up)
        a, b, d, e = [(*v, z + h) for v in (a, b, d, e)]
        k = PICK[int(abs(p.centroid.x) * 7.3 + abs(p.centroid.y) * 3.1) % len(PICK)] + 1
        face([a, b, m1, m0], k); face([d, e, m0, m1], k); face([b, d, m1], 0); face([e, a, m0], 0); face([a, e, d, b], 0)
    else:
        flat.setdefault((z, h, "school" if school else "flat"), []).append(p.simplify(0.4))
for (z, h, k), ps in flat.items():
    slab("b", unary_union(ps), z - 1, z + h, {"school": SCHOOL, "flat": CLAY, "house": CLAY}[k], 0 if k == "house" else 0.25)
me = bpy.data.meshes.new("roofs"); me.from_pydata(vs, [], fs); me.materials.append(CLAY)
for m in ROOFS: me.materials.append(m)
me.polygons.foreach_set("material_index", ms); me.validate()
ro = bpy.data.objects.new("roofs", me); S.collection.objects.link(ro)

bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=1); ball = bpy.context.object; ball.data.materials.append(TREE)
for f in ball.data.polygons: f.use_smooth = True
for i, (x, y) in enumerate(trees):
    o = bpy.data.objects.new("t", ball.data); r = 3 + (i * 7 % 5) * 0.35
    o.scale, o.location = (r, r, r * 1.15), (x, y, r * 1.2 - (D if zones.contains(Point(x, y)) else 0)); S.collection.objects.link(o)
ball.location.z = -500

if MODE == "wet":
    m = bpy.data.materials.new("water"); m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links; n.clear()
    out = n.new("ShaderNodeOutputMaterial"); mix = n.new("ShaderNodeMixShader"); tr = n.new("ShaderNodeBsdfTransparent"); pr = n.new("ShaderNodeBsdfPrincipled")
    tr.inputs[0].default_value = rgb("#9CCBE6"); pr.inputs["Base Color"].default_value = rgb("#2490CE"); pr.inputs["Roughness"].default_value = 0.16
    mix.inputs[0].default_value = 0.62
    g = n.new("ShaderNodeNewGeometry"); t = n.new("ShaderNodeTexNoise"); t.inputs["Scale"].default_value = 0.16; t.inputs["Detail"].default_value = 3; t.inputs["Distortion"].default_value = 1.2
    u = n.new("ShaderNodeBump"); u.inputs["Strength"].default_value = 0.9; u.inputs["Distance"].default_value = 2.6
    l.new(g.outputs["Position"], t.inputs["Vector"]); l.new(t.outputs["Fac"], u.inputs["Height"]); l.new(u.outputs["Normal"], pr.inputs["Normal"])
    l.new(tr.outputs[0], mix.inputs[1]); l.new(pr.outputs[0], mix.inputs[2]); l.new(mix.outputs[0], out.inputs[0])
    board("water", zones.buffer(0.4), -D + 1.4, -D + 1.6, m)

if AIR and "usual" in AIR:
    WAY, CASE, RED, INK = mat("way", "#007A45", 0.9), mat("case", "#FFFFFF", 0.7), mat("red", "#D9290B", 0.6), mat("ink", "#14302B", 0.7)
    wet = unary_union([LineString(p["pts"]) for p in AIR["usual"] if p["wet"]]); allp = unary_union([LineString(p["pts"]) for p in AIR["usual"]]); dry = LineString(AIR["dry"])
    # The red part gets the zone's own light blue around it, so it reads as lying on the water.
    shore = wet.buffer(8, cap_style=2).difference(dry.buffer(8))
    board("case", unary_union([dry, allp]).buffer(8).difference(shore), 0.2, 1.7, CASE); board("shore", shore, 0.2, 1.7, mat("shore", "#5FA9D2", 0.7))
    board("way", dry.buffer(5.4), 1.0, 2.6, WAY); board("usual", allp.difference(wet.buffer(1)).difference(dry.buffer(5.4)).buffer(5, cap_style=2), 1.0, 2.8, INK); board("wet", wet.buffer(5.4), 1.0, 3.2, RED)
elif AIR and AIR["ways"]:
    lines = unary_union([LineString(w) for w in AIR["ways"]])
    WAY, CASE, RED = mat("way", "#007A45", 0.9), mat("case", "#FFFFFF", 0.7), mat("red", "#D9290B", 0.5)
    board("case", lines.buffer(8), 0.2, 1.7, CASE); board("way", lines.buffer(5.4), 1.0, 2.6, WAY)
    piece = unary_union([LineString(p) for p in AIR["piece"]])
    board("piece", piece.buffer(7, cap_style=2), 1.0, 3.6, RED)
    for pts, m in ((sorted({tuple(w[0]) for w in AIR["ways"]}), WAY), ([tuple(p) for p in AIR["left"]], RED)):
        # One shape for all of them, because some corners are close enough to touch.
        board("dotw", unary_union([Point(q).buffer(11.5) for q in pts]), 0, 3.4, CASE); board("dot", unary_union([Point(q).buffer(8.4) for q in pts]), 1, 5.0, m)

# ---- light: one big warm lamp low on the left, soft sky ----
sun = bpy.data.lights.new("sun", "SUN"); sun.energy, sun.angle, sun.color = 3.45, math.radians(3), (1, 0.85, 0.64)
so = bpy.data.objects.new("sun", sun); so.rotation_euler = Vector((0.86, -0.34, -0.50)).to_track_quat("-Z", "Y").to_euler(); S.collection.objects.link(so)
w = bpy.data.worlds.new("w"); S.world = w; w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = (0.80, 0.90, 1.0, 1); w.node_tree.nodes["Background"].inputs[1].default_value = 0.5

# ---- camera ----
cam = bpy.data.cameras.new("c"); co = bpy.data.objects.new("c", cam); S.collection.objects.link(co); S.camera = co
wm, hm = X1 - X0, Y1 - Y0
cx, cy = (X0 + X1) / 2, (Y0 + Y1) / 2
co.rotation_euler = (TILT, 0, 0)
co.location = (cx, cy - math.sin(TILT) * 2000, math.cos(TILT) * 2000)
cam.type, cam.clip_end = "ORTHO", 6000
if AIR:
    cam.type, cam.lens = "PERSP", AIR["lens"]
    co.location = AIR["cam"]; co.rotation_euler = (Vector(AIR["look"]) - Vector(AIR["cam"])).to_track_quat("-Z", "Y").to_euler()
rw, rh = round(wm * PPM), round(hm * PPM)
S.render.resolution_x, S.render.resolution_y = rw, rh
cam.sensor_fit = "HORIZONTAL"; cam.ortho_scale = wm
S.render.resolution_y = round(rh * math.cos(TILT))  # stretched back to a true plan by finish.py
if AIR:
    S.render.resolution_x, S.render.resolution_y = AIR["size"]
    from bpy_extras.object_utils import world_to_camera_view as see
    bpy.context.view_layer.update()
    spot = lambda x, y, z=4: [round(100 * v, 2) for v in (lambda c: (c.x, 1 - c.y))(see(S, co, Vector((x, y, z))))]
    marks = {k: spot(*v) for k, v in AIR.get("marks", {}).items()}
    if "piece" in AIR:
        mid = unary_union([LineString(p) for p in AIR["piece"]]).centroid; marks["piece"] = spot(mid.x, mid.y)
    print("SPOTS", json.dumps({**marks, "school": spot(0, 0, 10)}))

S.render.engine = "CYCLES"
p = bpy.context.preferences.addons["cycles"].preferences; p.compute_device_type = "METAL"; p.get_devices()
for d in p.devices: d.use = d.type == "METAL"
S.cycles.device, S.cycles.samples, S.cycles.use_denoising = "GPU", SAMPLES, True
S.cycles.max_bounces = 5
S.view_settings.view_transform, S.view_settings.look = "Standard", "None"
S.render.image_settings.file_format = "PNG"; S.render.filepath = OUT
bpy.ops.render.render(write_still=True)
