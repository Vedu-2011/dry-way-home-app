"""Save the flood shapes and paths for each of the 60 boxes. Usage: 2_fetch.py fema|osm. Resumes from cache."""
import json, math, os, sys, gzip, time
from concurrent.futures import ThreadPoolExecutor
from common import *
HALF = 2000
def box(s, half=HALF):
    dy = half / 110900; dx = half / (111320 * math.cos(math.radians(s["lat"])))
    return round(s["lon"] - dx, 6), round(s["lat"] - dy, 6), round(s["lon"] + dx, 6), round(s["lat"] + dy, 6)
OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter", "https://overpass.kumi.systems/api/interpreter", "https://maps.mail.ru/osm/tools/overpass/api/interpreter"]
def fema(s):
    try: return fema_pages(s)
    except RuntimeError: return fema_one_by_one(s)
def fema_one_by_one(s):
    """For boxes holding a polygon too big for a page: one shape per request. A shape FEMA's server still cannot send whole is asked for simplified by at most 0.000002 degrees (about 0.2 m)."""
    w, so, e, n = box(s)
    ids = post(FEMA, dict(geometry=f"{w},{so},{e},{n}", geometryType="esriGeometryEnvelope", inSR=4326, spatialRel="esriSpatialRelIntersects", where="1=1", returnIdsOnly="true", f="json"),
               check=lambda d: "objectIds" in d)["objectIds"]
    feats = []
    for i in sorted(ids):
        p = dict(objectIds=i, outSR=4326, outFields="OBJECTID,DFIRM_ID,FLD_ZONE,ZONE_SUBTY,SFHA_TF", geometryPrecision=7, f="geojson"); ok = lambda d: len(d.get("features", [])) == 1
        try: d = post(FEMA, p, tries=2, check=ok)
        except RuntimeError:
            d = post(FEMA, {**p, "maxAllowableOffset": 0.000002}, check=ok); print("simplified 0.2 m: case", s["case"], "shape", i, flush=True)
        feats += d["features"]
    return feats
def fema_pages(s):
    w, so, e, n = box(s); feats = []; page = 40; off = 0
    while True:
        d = post(FEMA, dict(geometry=f"{w},{so},{e},{n}", geometryType="esriGeometryEnvelope", inSR=4326, outSR=4326, spatialRel="esriSpatialRelIntersects",
            where="1=1", outFields="OBJECTID,DFIRM_ID,FLD_ZONE,ZONE_SUBTY,SFHA_TF", orderByFields="OBJECTID", geometryPrecision=7,
            resultOffset=off, resultRecordCount=page, f="geojson"), tries=2, check=lambda d: "features" in d and "error" not in d)
        feats += d["features"]
        more = d.get("exceededTransferLimit") or d.get("properties", {}).get("exceededTransferLimit")
        if not more and len(d["features"]) < page: return feats
        off += len(d["features"])
        if not d["features"]: return feats
def osm(s):
    w, so, e, n = box(s)
    q = f"[out:json][timeout:50];way[highway]({so},{w},{n},{e});out body geom;"
    err = None
    for u in sorted(OVERPASS, key=lambda u: (not cached(u, {"data": q}), -OVERPASS.index(u))):   # saved answer first, then the mirror that is up
        try:
            return post(u, {"data": q}, tries=2, timeout=55, check=lambda d: d.get("elements") is not None and "remark" not in d)
        except RuntimeError as x: err = x
    raise err
if __name__ == "__main__":
    kind = sys.argv[1]; schools = json.load(open(os.path.join(HERE, "sample.json")))["schools"]
    if len(sys.argv) > 2: schools = schools[:int(sys.argv[2])]
    t0 = time.time()
    def go(s):
        try:
            d = dict(fema=fema, osm=osm)[kind](s); return s["case"], len(d if kind == "fema" else d["elements"])
        except Exception as e: return s["case"], f"FAIL {e}"
    with ThreadPoolExecutor(3 if kind == "fema" else 2) as ex: res = list(ex.map(go, schools))
    print(kind, round(time.time() - t0), "s", res)
