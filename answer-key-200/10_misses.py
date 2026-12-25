"""Print the tables of misses for RESULTS.md from the saved files. The causes were worked out with 8_why.py and 9_look.mts."""
import json, os
H = os.path.dirname(os.path.abspath(__file__)); J = lambda f: {r["case"]: r for r in json.load(open(os.path.join(H, f)))}
K, F, A, R = J("key.json"), J("app-first.json"), J("app-again.json"), J("answers.json"); DRY, NONE, CANT = "dry way found", "no dry way found on this map", "can't tell"
SHORT = {DRY: "dry way", NONE: "no dry way", CANT: "can't tell", None: "server error"}
OWN = {123: "**Bridge and length.** The one way round uses a bridge over the zone and is {maybe} m.", 134: "**Bridge and length.** The only walk uses a bridge over the zone and is {maybe} m.",
       193: "**Bridge and arrival point.** The way round uses a bridge over the zone, and the app cuts 65 m from a street to the school. The key only arrives by the nearest path.",
       174: "**Smaller map.** Inside the app's 1,600 m the streets don't join up. The key's 2,000 m map has a dry walk of {dry} m, over its limit.", 188: "**Smaller map.** Inside the app's 1,600 m the streets don't join up. In the key's map they do, over {usual} m, and that walk touches the zone.",
       146: "**Smaller map.** The key's dry walk is {dry} m, over its limit, and leaves the app's map.", 145: "**A highway in between.** The app won't cut across US 40 to reach the school. The key joins from {gap} m away without looking for one.",
       120: "**Bridge.** Same rule, marked before the run.", 9: "**Arrival point.** The app may reach the school from another nearby path. The key finds a dry way too when its nearest-path rule is off.", 88: "**Arrival point.** The app may reach the school from another nearby path. The key finds a dry way too when its nearest-path rule is off."}
def cause(c):
    k, a = K[c], A[c]
    if a["answer"] is None: return "**Server error twice.** The street-map server refused or dropped the request both times."
    if c in OWN: return OWN[c].format(maybe=f'{a.get("maybe_m") or 0:,}', dry=f'{k["dry_m"] or 0:,}', usual=f'{k["usual_m"] or 0:,}', gap=k.get("gap_m"))
    if a["answer"] == DRY and k["answer"] == NONE and k["dry_m"] and k["dry_m"] > 3200: return f'**Length.** Both found a dry walk: {k["dry_m"]:,} m in the key, {a["dry_m"]:,} m in the app. The key stops at 3,200 m.'
    if k["bridge_decides"] and a["reason"] == "bridge": return "**Bridge.** The key counts a bridge over the zone as wet, the app says it can't tell. Marked before the run."
    raise SystemExit(f"no cause for {c}")
name = lambda c: f'{K[c]["name"].strip()}, {K[c]["state"]}'.replace("|", "/").replace("  ", " ")
def left(settled):
    print("| Walk | School | Key | App | Cause |\n| --- | --- | --- | --- | --- |")
    for c in K:
        if K[c]["settled"] == settled and K[c]["answer"] != A[c]["answer"]: print(f'| {c} | {name(c)} | {SHORT[K[c]["answer"]]} | {SHORT[A[c]["answer"]]} | {cause(c)} |')
print("## settled, left after asking once more\n"); left(True); print("\n## unsettled\n"); left(False)
print("\n## server error on the first try, then an answer\n\n| Walk | School | Settled | Error | Key | App, second ask |\n| --- | --- | --- | --- | --- | --- |")
for c in K:
    if F[c].get("firstTryError") and A[c]["answer"]: print(f'| {c} | {name(c)} | {"yes" if K[c]["settled"] else "no"} | {F[c]["firstTryError"].replace("streets: ", "")} | {SHORT[K[c]["answer"]]} | {SHORT[A[c]["answer"]]} |')
