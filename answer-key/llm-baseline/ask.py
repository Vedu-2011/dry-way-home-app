"""Asks the chatbot. One fresh session per walk, no tools, an empty folder, one at a time. Python 3 only, and a signed-in `claude`.
Run: python3 answer-key/llm-baseline/ask.py practice   two made-up schools, to check the answer line
     python3 answer-key/llm-baseline/ask.py walks      the 60 walks. Refuses unless the plan, prompt and code are committed and pushed
Each reply is saved as it lands and never asked for again, so a stopped run carries on. Only a call that brought back no reply is tried again."""
import datetime as dt, json, os, pathlib, subprocess, sys, tempfile, time
sys.dont_write_bytecode = True
import prompt
HERE = pathlib.Path(__file__).resolve().parent; REPO = HERE.parent.parent
MODEL, EFFORT = "claude-sonnet-5-6", "high"
FROZEN = [f"answer-key/llm-baseline/{f}" for f in ("PLAN.md", "PROMPT.md", "prompt.py", "questions.json", "ask.py", "score.py")]
FLAGS = ["-p", "--safe-mode", "--strict-mcp-config", "--disable-slash-commands", "--no-session-persistence", "--tools", "", "--model", MODEL, "--effort", EFFORT, "--output-format", "stream-json", "--verbose", "--system-prompt", prompt.SYSTEM]
# No API key, so it runs on the plan and nothing is billed. Nothing about the session that started this script gets through either.
ENV = {k: v for k, v in os.environ.items() if not k.startswith(("ANTHROPIC", "CLAUDE", "ECC_", "MCP"))}

def call(text):
    """one try. Gives the saved record, or a short reason why no reply came back"""
    with tempfile.TemporaryDirectory(prefix="empty-") as empty:
        at, t = f"{dt.datetime.now(dt.timezone.utc):%Y-%m-%d %H:%M:%S} UTC", time.perf_counter()
        try: r = subprocess.run(["claude", *FLAGS], input=text, capture_output=True, text=True, cwd=empty, env=ENV, timeout=900)
        except subprocess.TimeoutExpired: return None, "no reply in 15 minutes"
        wall = round((time.perf_counter() - t) * 1000)
    E = []
    for line in r.stdout.splitlines():
        try: E.append(json.loads(line))
        except ValueError: pass
    start = next((e for e in E if e.get("type") == "system" and e.get("subtype") == "init"), {}); end = next((e for e in E if e.get("type") == "result"), None)
    if not end or end.get("is_error") or end.get("subtype") != "success": return None, str((end or {}).get("result") or r.stderr or "no result")[:200]
    # Only these fields are kept. The rest holds folder names and session ids from this Mac.
    return dict(asked_at=at, reply=end["result"], models=sorted(end.get("modelUsage", {})), turns=end.get("num_turns"), stop=end.get("stop_reason"), tools=start.get("tools"), mcp=start.get("mcp_servers"), key=start.get("apiKeySource"),
        tokens={k: end["usage"].get(k) for k in ("input_tokens", "cache_creation_input_tokens", "cache_read_input_tokens", "output_tokens")}, api_ms=end.get("duration_api_ms"), wall_ms=wall), None

def ask(q, text, folder, **extra):
    path = HERE / "replies" / folder / f"{q}.json"
    if path.exists(): return
    lost = []
    while True:
        out, why = call(text)
        if out: break
        lost.append(why); print("  no reply:", why, flush=True)
        if len(lost) >= 3: sys.exit("three tries with no reply, stopping. Run it again later.")
        time.sleep(60)
    if out["models"] != [MODEL] or out["tools"] or out["mcp"] or out["key"] not in (None, "none"): sys.exit(f"not the planned setup, stopping without saving: {out['models']} {out['tools']} {out['mcp']} {out['key']}")
    path.parent.mkdir(parents=True, exist_ok=True); tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(dict(q=q, **extra, lost_tries=lost, **out), indent=1, ensure_ascii=False) + "\n"); tmp.rename(path)
    print(q, f"{out['api_ms'] / 1000:.1f} s", out["tokens"]["output_tokens"], "tokens", flush=True)      # not the answer, so nobody watches a score build up

def git(*a): return subprocess.run(["git", "-C", str(REPO), *a], capture_output=True, text=True, check=True).stdout.strip()
def guard():
    git("ls-files", "--error-unmatch", *FROZEN)
    assert not git("status", "--porcelain", "--", *FROZEN), "the plan, prompts or code changed since the commit"
    head = git("log", "-1", "--format=%H", "--", *FROZEN); git("merge-base", "--is-ancestor", head, "origin/llm-baseline"); return head

PRACTICE = [dict(name="MADE UP HILLTOP ELEMENTARY", city="DENVER", state="CO", school_lat=39.7001, school_lon=-104.9401, start_lat=39.7041, start_lon=-104.9441),
    dict(name="MADE UP RIVERBANK MIDDLE", city="NEW ORLEANS", state="LA", school_lat=29.9601, school_lon=-90.0601, start_lat=29.9641, start_lon=-90.0561)]
def main(what):
    if what == "practice":
        for i, w in enumerate(PRACTICE, 1): ask(f"practice-{i}", prompt.fill(w), "practice")
        return
    if what != "walks": sys.exit(__doc__)
    plan, Q = guard(), json.loads((HERE / "questions.json").read_text())
    for w in Q: ask(f"{w['case']:02d}", prompt.fill(w), "walks", plan_commit=plan)
    print(len(Q), "walks done")
if __name__ == "__main__": main(sys.argv[1] if len(sys.argv) > 1 else "")
