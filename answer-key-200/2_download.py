"""Save the flood shapes or the streets for each school. Usage: 2_download.py fema|osm. One request at a time in each, so 2 in all when both run. Resumes from saved replies."""
import datetime as dt, json, os, sys
from common200 import *
STOP = dt.datetime(2026, 12, 27, 5, 0, tzinfo=dt.timezone.utc)   # Sat Dec 26, 9:00 PM Pacific
kind = sys.argv[1]; use(polite); bad = []
S = json.load(open(os.path.join(HERE, "sample.json")))["schools"]
for s in S:
    if dt.datetime.now(dt.timezone.utc) > STOP: sys.exit(f"9 PM Saturday, stopped before case {s['case']}")
    try: d = getattr(fetch, kind)(s); print(s["case"], len(d if kind == "fema" else d["elements"]), flush=True)
    except RuntimeError as e: bad.append(s["case"]); print(s["case"], "FAILED", str(e)[:150], flush=True)
print(kind, "done,", len(S) - len(bad), "saved, failed:", bad)
