"""Draw the 200 schools as METHOD.md says. The same steps as ../answer-key/1_sample.py, with the seed, the cap and the left-out list of this test. Resumes from saved replies."""
import csv, json, os, random, re, subprocess
from concurrent.futures import ThreadPoolExecutor
from common200 import *
APP = "48cf0d8"; J = lambda *p: json.load(open(os.path.join(*p)))
STATES = set("AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split())

def left_out(ids):
    lists = {"first test (60 schools)": {s["id"] for s in J(FIRST, "sample.json")["schools"]}, "data/walks.json": {r["id"] for r in J(REPO, "data", "walks.json")["rows"]},
             "flood check": {r["id"] for r in csv.DictReader(open(os.path.join(DATA, "out", "flood-check-schools.csv")))}, "ready-made schools": set(J(REPO, "data", "prebuilt.json")["ids"])}
    text = subprocess.run(["git", "-C", REPO, "grep", "-hoE", "[0-9]{12}", APP, "--", "src", "data", "public", "tests", "scripts", "docs", "answer-key"], capture_output=True, text=True, check=True).stdout
    lists["any other id in the scored commit"] = (set(text.split()) & ids) - set().union(*lists.values())
    return lists

def near(r):
    return common.post(common.FEMA, dict(geometry=f'{r["LON"]},{r["LAT"]}', geometryType="esriGeometryPoint", inSR=4326, spatialRel="esriSpatialRelIntersects",
        distance=800, units="esriSRUnit_Meter", where="SFHA_TF='T'", returnCountOnly="true", f="json"), check=lambda d: "count" in d)["count"]

if __name__ == "__main__":
    use(polite); os.makedirs(BIG, exist_ok=True)
    schools = J(DATA, "raw", "schools.json"); admin = {r["NCESSCH"]: r for r in J(DATA, "raw", "admin.json")["rows"]}
    lists = left_out({r["NCESSCH"] for r in schools["rows"]}); gone = set().union(*lists.values()); frame, dropped = [], {}
    for r in schools["rows"]:
        a = admin.get(r["NCESSCH"])
        why = ("outside 50 states + DC" if r["STATE"] not in STATES else "no admin record" if not a else
               "closed, inactive or future" if a["SY_STATUS_TEXT"] in ("Closed", "Inactive", "Future") else
               "fully virtual" if a["VIRTUAL"] == "Full Virtual" else "used before" if r["NCESSCH"] in gone else None)
        if why: dropped[why] = dropped.get(why, 0) + 1
        else: frame.append(r)
    frame.sort(key=lambda r: r["NCESSCH"]); random.Random(SEED).shuffle(frame)
    json.dump({"counts": {k: len(v) for k, v in lists.items()}, "all": len(gone), "ids": sorted(gone)}, open(os.path.join(HERE, "excluded.json"), "w"), indent=1)
    kept, log, per, i = [], [], {}, 0
    full = lambda r: per.get(r["STATE"], 0) >= PER_STATE
    with ThreadPoolExecutor(2) as ex:
        while len(kept) < COUNT:
            batch = frame[i:i + 8]; i += 8
            asked = dict(zip([r["NCESSCH"] for r in batch if not full(r)], ex.map(near, [r for r in batch if not full(r)])))
            for r in batch:
                if len(kept) == COUNT: break
                s, n = r["STATE"], asked.get(r["NCESSCH"])
                verdict = f"state already has {PER_STATE}" if full(r) else "no zone within 800 m" if not n else "kept"
                log.append([r["NCESSCH"], s, verdict])
                if verdict == "kept":
                    assert r["NCESSCH"] not in gone
                    per[s] = per.get(s, 0) + 1
                    kept.append(dict(case=len(kept) + 1, group="plain" if len(kept) % 2 == 0 else "across", id=r["NCESSCH"], name=r["NAME"], city=r["CITY"], state=s, lat=r["LAT"], lon=r["LON"]))
            print(len(log), "looked at,", len(kept), "kept", flush=True)
    with open(os.path.join(HERE, "sample.json"), "w") as f:
        json.dump(dict(seed=SEED, ncesReadAt=schools["readAt"], frame=len(frame), dropped=dropped, drawn=len(log), states=len(per), schools=kept, log=log), f, indent=1)
    print(len(frame), dropped, "states", len(per), per)
