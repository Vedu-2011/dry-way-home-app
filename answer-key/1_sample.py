"""Draw 60 schools as METHOD.md says. Usage: 1_sample.py <schools.json> <admin.json>"""
import json, random, sys, os
from concurrent.futures import ThreadPoolExecutor
from common import *
STATES = set("AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split())
schools = json.load(open(sys.argv[1])); admin = {r["NCESSCH"]: r for r in json.load(open(sys.argv[2]))["rows"]}
frame, dropped = [], {}
for r in schools["rows"]:
    a = admin.get(r["NCESSCH"])
    why = ("outside 50 states + DC" if r["STATE"] not in STATES else "no admin record" if not a else
           "closed, inactive or future" if a["SY_STATUS_TEXT"] in ("Closed", "Inactive", "Future") else
           "fully virtual" if a["VIRTUAL"] == "Full Virtual" else None)
    if why: dropped[why] = dropped.get(why, 0) + 1
    else: frame.append(r)
frame.sort(key=lambda r: r["NCESSCH"])
random.Random(SEED).shuffle(frame)

def near(r):
    d = post(FEMA, dict(geometry=f'{r["LON"]},{r["LAT"]}', geometryType="esriGeometryPoint", inSR=4326, spatialRel="esriSpatialRelIntersects",
        distance=800, units="esriSRUnit_Meter", where="SFHA_TF='T'", returnCountOnly="true", f="json"), check=lambda d: "count" in d)
    return d["count"]
kept, log, per = [], [], {}
i = 0
with ThreadPoolExecutor(3) as ex:
    while len(kept) < 60:
        batch = frame[i:i + 12]; i += 12
        for r, n in zip(batch, ex.map(near, batch)):
            if len(kept) == 60: break
            s = r["STATE"]
            verdict = "no zone within 800 m" if not n else "state already has 4" if per.get(s, 0) >= 4 else "kept"
            log.append([r["NCESSCH"], s, verdict])
            if verdict == "kept":
                per[s] = per.get(s, 0) + 1
                kept.append(dict(case=len(kept) + 1, group="plain" if len(kept) % 2 == 0 else "across", id=r["NCESSCH"], name=r["NAME"],
                                 city=r["CITY"], state=s, lat=r["LAT"], lon=r["LON"]))
json.dump(dict(ncesReadAt=schools["readAt"], frame=len(frame), dropped=dropped, drawn=len(log), log=log, states=len(per), schools=kept),
          open(os.path.join(HERE, "sample.json"), "w"), indent=1)
print(len(frame), dropped, "drawn", len(log), "states", len(per), per)
