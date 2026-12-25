"""Score everything the way METHOD.md fixed in advance. Python 3 with the first test's requirements. Prints the tables and writes answers.json."""
import hashlib, importlib.util, json, os
from common200 import *
FOUND, NONE, CANT, line = s5.FOUND, s5.NONE, s5.CANT, s5.line
spec = importlib.util.spec_from_file_location("llm_score", os.path.join(FIRST, "llm-baseline", "score.py")); llm = importlib.util.module_from_spec(spec); spec.loader.exec_module(llm)   # its answer reader and its resampling
J = lambda f: json.load(open(os.path.join(HERE, f)))
sha = dict(reversed(l.split()) for l in open(os.path.join(HERE, "KEY.sha256")))
for f in ("key.json", "key.csv", "sample.json", "excluded.json"): assert hashlib.sha256(open(os.path.join(HERE, f), "rb").read()).hexdigest() == sha[f], f"{f} changed since the freeze"
key, first, again = J("key.json"), {r["case"]: r for r in J("app-first.json")}, {r["case"]: r for r in J("app-again.json")}
assert [k["case"] for k in key] == list(first) == list(again)
R = {k["case"]: J(f"replies/chatbot/{k['case']:03d}.json") for k in key if k.get("start_lat") is not None}
school = {k["case"]: NONE if k.get("baseline_school_in_zone") else FOUND for k in key}
who = {"app, first try": {c: r["answer"] for c, r in first.items()}, "app, failed asked once more": {c: r["answer"] for c, r in again.items()}, "school only": school,
       "always yes": {k["case"]: FOUND for k in key}, "chatbot": {c: llm.read(r["reply"]) for c, r in R.items()}}
S = [k for k in key if k["settled"]]; ok = lambda w, rows: [int(who[w].get(k["case"]) == k["answer"]) for k in rows]; err = lambda r: r.get("firstTryError") is not None
print(len(key), "walks,", len(S), "settled,", len(key) - len(S), "unsettled,", sum(k.get("start_lat") is None for k in key), "of them with no start point or no maps")
for name, rows in (("settled (main score)", S), ("settled, plain", [k for k in S if k["group"] == "plain"]), ("settled, across", [k for k in S if k["group"] == "across"]), ("every walk with a main-rule answer", [k for k in key if k["answer"]])):
    print("\n" + name, "| key:", {a: sum(k["answer"] == a for k in rows) for a in (FOUND, NONE, CANT)}, "| app server errors, first try:", sum(err(first[k["case"]]) for k in rows), "still failing:", sum(again[k["case"]]["answer"] is None for k in rows))
    for w in who: print(f"  {w:28s}", line(sum(ok(w, rows)), len(rows)))
none = [k for k in S if k["answer"] == NONE]; print("\nsays dry, key says none, settled")
for w in who: b = [k["case"] for k in none if who[w].get(k["case"]) == FOUND]; print(f"  {w:28s}", line(len(b), len(none)), b if w.startswith("app") else "")
print("\nkey -> answer, settled")
for w in who: print(" ", w, {a: {b or "error": n for b in (FOUND, NONE, CANT, None) if (n := sum(k["answer"] == a and who[w].get(k["case"]) == b for k in S))} for a in (FOUND, NONE, CANT)})
print("\nahead or behind, settled, 95% range from resampling")
for w in ("app, first try", "app, failed asked once more"):
    for b in ("school only", "always yes", "chatbot"): print(f"  {w} minus {b}", llm.gap(ok(w, S), ok(b, S)))
print("\nby state, settled: app first try, asked once more, of")
for s in sorted({k["state"] for k in key}): rows = [k for k in S if k["state"] == s]; print(" ", s, sum(ok("app, first try", rows)), sum(ok("app, failed asked once more", rows)), "of", len(rows), "settled,", sum(k["state"] == s for k in key), "drawn")
print("\nevery app miss after asking once more, and every first-try error")
for k in key:
    c, a = k["case"], again[k["case"]]
    if k["answer"] is None or a["answer"] != k["answer"] or err(first[c]):
        print(c, k["group"], "settled" if k["settled"] else f"unsettled {k['flips']}", k["state"], k["name"], "| key:", k["answer"], k.get("usual_m"), k.get("dry_m"), k.get("why"), "bridge decides" if k.get("bridge_decides") else "", "| app:", a["answer"], {f: v for f, v in a.items() if f not in ("case", "answer") and v is not None})
ms = sorted(r["api_ms"] for r in R.values()); print("\nchatbot: median ms", ms[len(ms) // 2], "slowest", ms[-1], "| calls that brought back nothing", sum(len(r["lost_tries"]) for r in R.values()), "| can't be read", sum(who["chatbot"][c] is None for c in R))
json.dump([dict(case=k["case"], state=k["state"], group=k["group"], settled=k["settled"], key=k["answer"], **{w: who[w].get(k["case"]) for w in who}) for k in key], open(os.path.join(HERE, "answers.json"), "w"), indent=1)
