"""Points the first test's code at this test's folder, seed and saved files. The first test's files are loaded, never changed."""
import importlib, os, shutil, sys, threading, time
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__)); FIRST = os.path.join(HERE, "..", "answer-key"); REPO = os.path.join(HERE, "..")
DATA = os.path.expanduser("~/Hackathons/_data/dryway"); BIG = os.environ.get("DRYWAY_200") or os.path.join(DATA, "out", "answer-key-200")   # saved maps, too large for the repo
SEED, COUNT, PER_STATE = 20261225, 200, 6
sys.path[:0] = [FIRST]
import common
common.CACHE = os.path.join(BIG, "cache"); common.SEED = SEED
fetch, starts, recheck, s5 = (importlib.import_module(m) for m in ("2_fetch", "3_starts_and_key", "4_recheck", "5_score"))
starts.SEED = SEED; starts.HERE = recheck.HERE = BIG
real_post, two = common.post, threading.Semaphore(2)

def room():
    free = shutil.disk_usage(BIG).free / 1e9
    if free < 9.5: sys.exit(f"only {free:.1f} GB free, stopping")

def polite(url, params, **kw):
    """at most 2 requests at a time from one script, and a wait after each real one"""
    if common.cached(url, params): return real_post(url, params, **kw)
    with two:
        room(); d = None
        try: d = real_post(url, params, **kw)
        finally: time.sleep(1)
    return d

def offline(url, params, **kw):
    if not common.cached(url, params): raise RuntimeError("not downloaded")
    return real_post(url, params, **kw)

def use(post): common.post = fetch.post = post
