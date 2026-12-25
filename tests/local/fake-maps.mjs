// A stand-in for the school list, FEMA and the street servers, for security tests on this computer only.
// It answers with a made-up town and lets nothing out to the internet. Schools: ids 990000000001 to 990000000999.
const real = globalThis.fetch;
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const school = (n) => ({ attributes: { NCESSCH: String(990000000000 + n), NAME: `Pretend ${n} Elementary`, STREET: `${n} Main St`, CITY: "MADEUP", STATE: "KS", LAT: 38 + n / 1000, LON: -98 } });

function streets(ql) {
  const [s, w, n, e] = ql.match(/\[bbox:([^\]]+)\]/)[1].split(",").map(Number);
  const LINES = 21;
  const lat = (i) => s + ((n - s) * i) / (LINES - 1);
  const lon = (i) => w + ((e - w) * i) / (LINES - 1);
  const all = [...Array(LINES).keys()];
  const way = (id, name, spots) => ({ type: "way", id, nodes: spots.map(([a, b]) => 1 + a * 100 + b), geometry: spots.map(([a, b]) => ({ lat: lat(a), lon: lon(b) })), tags: { highway: "residential", name } });
  return {
    osm3s: { timestamp_osm_base: "2026-12-24T00:00:00Z" },
    elements: [...all.map((a) => way(1000 + a, `Row ${a}`, all.map((b) => [a, b]))), ...all.map((b) => way(2000 + b, `Line ${b}`, all.map((a) => [a, b])))],
  };
}
function flood(box) {
  const [w, s, e, n] = box.split(",").map(Number);
  const [x0, x1, y0, y1] = [w + (e - w) * 0.6, w + (e - w) * 0.66, s + (n - s) * 0.42, s + (n - s) * 0.58];
  return { features: [{ attributes: { FLD_ZONE: "AE", SFHA_TF: "T" }, geometry: { rings: [[[x0, y0], [x0, y1], [x1, y1], [x1, y0], [x0, y0]]] } }] };
}

globalThis.fetch = async (input, init) => {
  const url = new URL(typeof input === "string" || input instanceof URL ? input : input.url);
  if (["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) return real(input, init);
  const body = init?.body?.toString() ?? "";
  console.log(`[pretend] ${url.hostname}`);
  await wait(150);
  if (url.hostname === "nces.ed.gov") {
    const where = new URLSearchParams(body).get("where") ?? "";
    const id = where.match(/^NCESSCH = '99(\d{10})'$/);
    if (/^NCESSCH/.test(where)) return Response.json({ features: id && +id[1] > 0 && +id[1] < 1000 ? [school(+id[1])] : [] });
    return Response.json({ features: /PRETEND|MADEUP/.test(where) ? [1, 2, 3].map(school) : [] });
  }
  if (url.hostname === "hazards.fema.gov") return Response.json(flood(url.searchParams.get("geometry")));
  if (/overpass|maps\.mail\.ru/.test(url.hostname)) return Response.json(streets(new URLSearchParams(body).get("data")));
  throw new TypeError("fetch failed");
};
