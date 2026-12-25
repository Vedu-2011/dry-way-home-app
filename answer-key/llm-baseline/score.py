"""Scores the saved replies the way PLAN.md fixed in advance. python3 answer-key/llm-baseline/score.py   writes answers.json and prints the tables"""
import hashlib, importlib.util, json, pathlib, random, re, sys
sys.dont_write_bytecode = True
HERE = pathlib.Path(__file__).resolve().parent; KEY = HERE.parent
spec = importlib.util.spec_from_file_location("s5", KEY / "5_score.py"); s5 = importlib.util.module_from_spec(spec); spec.loader.exec_module(s5)   # the same Wilson formula
FOUND, NONE, CANT = s5.FOUND, s5.NONE, s5.CANT

def read(reply):
    """the last line that starts with ANSWER:, or None when it isn't one of the three"""
    L = [m.group(1) for l in reply.splitlines() if (m := re.match(r"[\s*_`>#]*answer[\s*_`]*:(.*)", l, re.I))]
    said = re.sub(r"[*_`<>\"“”]", "", L[-1]).replace("’", "'").strip().rstrip(".").strip().lower() if L else ""
    return said if said in (FOUND, NONE, CANT) else None

def gap(a, b, times=10_000):
    """a minus b in points, with a 95% range from resampling the walks"""
    d, r = [x - y for x, y in zip(a, b)], random.Random(20261225); n = len(d)
    t = sorted(sum(r.choices(d, k=n)) for _ in range(times)); lo, hi = t[int(times * .025)], t[int(times * .975) - 1]
    return dict(points=round(100 * sum(d) / n, 1), low=round(100 * lo / n, 1), high=round(100 * hi / n, 1), says="ahead" if lo > 0 else "behind" if hi < 0 else "too close to call")

def main():
    sha = dict(reversed(l.split()) for l in (KEY / "KEY.sha256").read_text().splitlines())
    assert hashlib.sha256((KEY / "key.json").read_bytes()).hexdigest() == sha["key.json"], "key.json changed since the checksum"
    J = lambda f: json.loads((KEY / f).read_text()); key = J("key.json")
    app, again = ({r["case"]: r["answer"] for r in J(f)} for f in ("engine-answers.json", "engine-answers-retry.json"))
    R = {k["case"]: json.loads((HERE / "replies/walks" / f"{k['case']:02d}.json").read_text()) for k in key}
    chat = {c: read(r["reply"]) for c, r in R.items()}
    who = {"app, first try": app, "app, after asking again": again, "school-only rule": {k["case"]: NONE if k["baseline_school_in_zone"] else FOUND for k in key}, "always 'dry way found'": {k["case"]: FOUND for k in key}, "chatbot": chat}
    S = [k for k in key if k["settled"]]; ok = lambda w, rows: [int(who[w][k["case"]] == k["answer"]) for k in rows]
    for name, rows in (("53 settled (main score)", S), ("settled, plain", [k for k in S if k["group"] == "plain"]), ("settled, across", [k for k in S if k["group"] == "across"]), ("all 60", key)):
        print("\n" + name)
        for w in who: print(f"  {w:26s}", s5.line(sum(ok(w, rows)), len(rows)))
    print("\nsays a dry way exists where the key says none, settled")
    none = [k for k in S if k["answer"] == NONE]
    for w in who: print(f"  {w:26s}", s5.line(sum(who[w][k["case"]] == FOUND for k in none), len(none)))
    print("\nkey -> chatbot, settled")
    for a in (FOUND, NONE, CANT): print("  ", a, {b or "bad reply": sum(k["answer"] == a and chat[k["case"]] == b for k in S) for b in (FOUND, NONE, CANT, None)})
    print("chatbot says can't tell: settled", sum(chat[k["case"]] == CANT for k in S), "all 60", sum(v == CANT for v in chat.values()), "| bad replies: settled", sum(chat[k["case"]] is None for k in S), "all 60", sum(v is None for v in chat.values()))
    for w in list(who)[:4]:
        a, b = ok(w, S), ok("chatbot", S); print(f"{w} minus chatbot", gap(a, b), "both right", sum(x and y for x, y in zip(a, b)), "only it", sum(x > y for x, y in zip(a, b)), "only chatbot", sum(x < y for x, y in zip(a, b)))
    ms = sorted(r["api_ms"] for r in R.values()); print("chatbot time, ms: median", (ms[29] + ms[30]) / 2, "slowest", ms[-1], "| lost tries", sum(len(r["lost_tries"]) for r in R.values()))
    (HERE / "answers.json").write_text(json.dumps([dict(case=k["case"], settled=k["settled"], group=k["group"], key=k["answer"], chatbot=chat[k["case"]], app_first=app[k["case"]], app_again=again[k["case"]]) for k in key], indent=1) + "\n")
if __name__ == "__main__": main()
