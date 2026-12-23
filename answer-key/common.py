"""Shared helpers: cached polite requests. Written for the answer key; nothing here comes from the app."""
import gzip, json, os, ssl, time, urllib.parse, urllib.request, hashlib
import certifi
TLS = ssl.create_default_context(cafile=certifi.where())
HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, "cache")
UA = "school-walk-map-research/1.0"
SEED = 20261228
FEMA = "https://hazards.fema.gov/arcgis/rest/services/public/NFHL/MapServer/28/query"

def cached(url, params):
    return os.path.exists(os.path.join(CACHE, hashlib.sha256((url + json.dumps(params, sort_keys=True)).encode()).hexdigest()[:24] + ".json.gz"))

def post(url, params, tries=5, timeout=60, check=lambda d: "error" not in d):
    key = hashlib.sha256((url + json.dumps(params, sort_keys=True)).encode()).hexdigest()[:24]
    path = os.path.join(CACHE, key + ".json.gz")
    if os.path.exists(path):
        return json.load(gzip.open(path))
    os.makedirs(CACHE, exist_ok=True)
    err = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, urllib.parse.urlencode(params).encode(), {"User-Agent": UA})
            d = json.loads(urllib.request.urlopen(req, timeout=timeout, context=TLS).read())
            if not check(d):
                raise RuntimeError(str(d)[:200])
            tmp = path + ".part"
            with gzip.open(tmp, "wt") as f:
                json.dump(d, f)
            os.replace(tmp, path)
            return d
        except Exception as e:
            err = e
            if i + 1 < tries:
                time.sleep(2 * 2 ** i)
    raise RuntimeError(f"gave up: {err}")
