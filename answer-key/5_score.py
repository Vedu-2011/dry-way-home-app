"""Compare the app's answers with the key, as METHOD.md fixed in advance. Usage: 5_score.py  (reads key.json and engine-answers.json)"""
import hashlib, json, math, os
HERE = os.path.dirname(os.path.abspath(__file__))
FOUND, NONE, CANT = "dry way found", "no dry way found on this map", "can't tell"
def wilson(k, n, z=1.959964):
    if not n: return (0, 0)
    p = k / n; m = (p + z * z / 2 / n) / (1 + z * z / n); h = z * math.sqrt(p * (1 - p) / n + z * z / 4 / n / n) / (1 + z * z / n)
    return m - h, m + h
def line(k, n):
    lo, hi = wilson(k, n); return f"{k} of {n} ({100*k/n:.1f}%, 95% interval {100*lo:.1f}% to {100*hi:.1f}%)" if n else "none"
if __name__ == "__main__":
    here = lambda f: os.path.join(HERE, f)
    for l in open(here("KEY.sha256")):   # refuse to score a key that was changed
        h, f = l.split()
        assert hashlib.sha256(open(here(f), "rb").read()).hexdigest() == h, f"{f} changed since the checksum"
    key = json.load(open(here("key.json"))); eng = {r["case"]: r for r in json.load(open(here("engine-answers.json")))}
    ok = lambda r: eng.get(r["case"], {}).get("answer") == r["answer"] and r["answer"] is not None
    base = lambda r: (NONE if r.get("baseline_school_in_zone") else FOUND) == r["answer"]
    S = [r for r in key if r["settled"]]
    for name, rows in (("settled", S), ("settled plain", [r for r in S if r["group"] == "plain"]), ("settled across", [r for r in S if r["group"] == "across"]), ("all 60", key)):
        print(f"{name:15s} app {line(sum(map(ok, rows)), len(rows))} | baseline {line(sum(map(base, rows)), len(rows))}")
    for name, rows in (("settled", S), ("all 60", key)):
        bad = lambda f: [r["case"] for r in rows if r["answer"] == NONE and f(r) == FOUND]
        print(name, "says dry, key says none: app", bad(lambda r: eng.get(r["case"], {}).get("answer")), "baseline", bad(lambda r: NONE if r.get("baseline_school_in_zone") else FOUND))
    print("table (key -> app), settled:")
    for a in (FOUND, NONE, CANT): print("  ", a, {b or "error": sum(r["answer"] == a and eng.get(r["case"], {}).get("answer") == b for r in S) for b in (FOUND, NONE, CANT, None)})
    for r in key:
        if not ok(r): e = eng.get(r["case"], {}); print("DIFF", r["case"], r["group"], "settled" if r["settled"] else f"unsettled {r['flips']}", r["state"], r["name"], "| key:", r["answer"], r.get("dry_m"), r.get("why"), "| app:", e.get("answer"), {k: v for k, v in e.items() if k not in ("case", "answer")})
