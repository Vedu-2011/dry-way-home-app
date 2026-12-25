import { afterEach, beforeEach, expect, test, vi } from "vitest";
import config from "../../next.config";

type Reply = (url: string, body: string) => unknown;
/** Pretend outside servers. Every school exists, and its map is one street. */
const wanted = (body: string) => new URLSearchParams(body).get("where")?.match(/^NCESSCH = '(\d{12})'$/)?.[1] ?? "000000000001";
let asked: string[] = [];
const fine: Reply = (url, body) => {
  if (url.includes("nces.ed.gov")) return { features: [{ attributes: { NCESSCH: wanted(body), NAME: "Test Elementary", STREET: null, CITY: "TESTVILLE", STATE: "TX", LAT: 30, LON: -95 } }] };
  if (url.includes("fema.gov")) return { features: [] };
  return { elements: [{ type: "way", id: 1, nodes: [1, 2], geometry: [{ lat: 30, lon: -95 }, { lat: 30.001, lon: -95 }], tags: { highway: "residential", name: "Main Street" } }], osm3s: { timestamp_osm_base: "2026-12-24T00:00:00Z" } };
};
function servers(reply: Reply = fine) {
  asked = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: { body?: URLSearchParams }) => {
    asked.push(String(url));
    return Response.json(reply(String(url), init?.body?.toString() ?? ""));
  }));
}
/** Fresh copies, so each test starts with nothing counted. */
async function routes() {
  vi.resetModules();
  const area = (await import("../../src/app/api/area/[id]/route")).GET;
  const schools = (await import("../../src/app/api/schools/route")).GET;
  const from = (ip: string, more = {}) => ({ headers: { "x-vercel-forwarded-for": ip, ...more } });
  return {
    area: (id: string, ip = "1.1.1.1", search = "", more = {}) => area(new Request(`http://x/api/area/${id}${search}`, from(ip, more)), { params: Promise.resolve({ id }) }),
    find: (search: string, ip = "1.1.1.1") => schools(new Request(`http://x/api/schools?${search}`, from(ip))),
  };
}
const id = (n: number) => String(n).padStart(12, "0");
beforeEach(() => servers());
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

test("maps: one visitor can't use up the map servers, and others still get theirs", async () => {
  const { area } = await routes();
  for (let i = 1; i <= 30; i++) expect((await area(id(i))).status).toBe(200);
  asked = [];
  const res = await area(id(31));
  expect(res.status).toBe(429);
  expect(await res.json()).toEqual({ error: "busy" });
  expect(res.headers.get("Cache-Control")).toBe("no-store");
  expect(asked).toEqual([]);
  // A made-up X-Forwarded-For is not a new visitor.
  expect((await area(id(32), "1.1.1.1", "", { "x-forwarded-for": "9.9.9.9" })).status).toBe(429);
  expect((await area(id(31), "2.2.2.2")).status).toBe(200);
});
test("maps: the count ends after ten minutes", async () => {
  vi.useFakeTimers();
  const { limiter } = await import("../../src/lib/limit");
  const few = limiter(1, 600_000);
  expect([few.take("a"), few.take("a"), few.take("b")]).toEqual([true, false, true]);
  vi.advanceTimersByTime(600_000);
  expect(few.size()).toBe(0); // the visitors are gone from memory too, as /privacy says
  expect(few.take("a")).toBe(true);
});
test("maps: extra words in the address are refused before any other server is asked", async () => {
  const { area } = await routes();
  for (const search of ["?x=1", `?x=${id(1)}`, "?id=2", `?id=${id(1)}&id=${id(1)}`]) expect((await area(id(1), "1.1.1.1", search)).status).toBe(404);
  expect(asked).toEqual([]);
  // A host may add the id itself.
  expect((await area(id(1), "1.1.1.1", `?nxtPid=${id(1)}`)).status).toBe(200);
});
test("maps: flood pages that never end are an error, not a map with a piece missing", async () => {
  servers((url, body) => (url.includes("fema.gov") ? { exceededTransferLimit: true, features: [{ attributes: { FLD_ZONE: "X", SFHA_TF: "F" }, geometry: { rings: [] } }] } : fine(url, body)));
  vi.spyOn(console, "error").mockImplementation(() => {});
  const { area } = await routes();
  const res = await area(id(1));
  expect(res.status).toBe(502);
  expect(await res.json()).toEqual({ error: "flood" });
  expect(asked.filter((u) => u.includes("fema.gov"))).toHaveLength(20);
});

test("search: one visitor can't use up the school list, and still gets the ready-made schools", async () => {
  const { find } = await routes();
  for (let i = 0; i < 120; i++) expect((await find(`q=Test+${i}`)).status).toBe(200);
  asked = [];
  const res = await find("q=Alcott+Elementary+Houston");
  expect(res.status).toBe(429);
  expect(await res.json()).toMatchObject({ error: "busy", matched: true, schools: [{ id: "482364002385" }] });
  expect(asked).toEqual([]);
  expect((await find("q=Test", "2.2.2.2")).status).toBe(200);
});
test("search: extra words in the address are refused", async () => {
  const { find } = await routes();
  for (const search of ["q=Test&x=1", "q=Test&q=Best", "x=1"]) expect((await find(search)).status).toBe(400);
  expect(asked).toEqual([]);
  expect(await (await find("")).json()).toEqual({ schools: [] });
});

test("maps: a huge shape in the public street map can't stop the server", async () => {
  // Anyone can draw one there. These are 200 and 9,000 kilometers wide, around the school and beside it.
  const shape = (tags: object, from: number, wide: number) => ({ type: "way", id: 9, nodes: [5, 6, 7, 5], tags, geometry: [[-from, -from], [wide, wide], [wide, -from], [-from, -from]].map(([a, b]) => ({ lat: 30 + a, lon: -95 + b })) });
  const { area } = await routes();
  let n = 0;
  for (const tags of [{ amenity: "school", name: "Zz" }, { leisure: "park", name: "Zz" }])
    for (const [from, wide] of [[1, 1], [1, 40], [-0.5, 40]]) {
      servers((url, body) => {
        if (/fema|nces/.test(url)) return fine(url, body);
        const map = fine(url, body) as { elements: object[] };
        return { ...map, elements: [...map.elements, shape(tags, from, wide)] };
      });
      const t = performance.now();
      const res = await area(id(++n));
      expect(performance.now() - t).toBeLessThan(1000);
      expect(res.status).toBe(200);
      expect(await res.json()).toMatchObject({ places: [], ways: [{ name: "Main Street" }] });
    }
});
test("maps: no kind of made-up street map can keep the server busy", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const { area } = await routes();
  const M = 1 / 111195; // about a meter
  const spot = ([x, y]: number[]) => ({ lat: 30 + y * M, lon: -95 + (x * M) / Math.cos(Math.PI / 6) });
  const ring = (x: number, y: number, w: number) => [[x, y], [x, y + w], [x + w, y + w], [x + w, y], [x, y]].map((p) => [spot(p).lon, spot(p).lat]);
  const list = <T,>(n: number, make: (i: number) => T) => Array.from({ length: n }, (_, i) => make(i));
  // Real flood maps can have thousands of corners: one dry square, and 2,500 small zones on its west side.
  const flood = [{ attributes: { FLD_ZONE: "X", SFHA_TF: "F" }, geometry: { rings: [ring(-1650, -1650, 3300)] } }, ...list(2500, (i) => ({ attributes: { FLD_ZONE: "AE", SFHA_TF: "T" }, geometry: { rings: [ring(-1500 + (i % 50) * 28, -1500 + Math.floor(i / 50) * 58, 6)] } }))];
  const way = (tags: object, points: number[][]) => ({ type: "way", id: 9, tags, nodes: points.map((p) => p[0] * 9999 + p[1]), geometry: points.map(spot) });
  const point = (name: string) => (i: number) => ({ type: "node", id: i, ...spot([200 + (i % 200) * 6, -1400 + Math.floor(i / 200) * 6]), tags: { amenity: "library", name: name || `Library ${i}` } });
  const zigzag = (n: number, x: number) => [...list(n, (i) => [x + i / 200, i % 2 ? 1500 : -1500]), [x, -1500]];
  const at = async (n: number, more: object[]) => {
    servers((url, body) => {
      if (url.includes("fema.gov")) return { features: flood };
      const map = fine(url, body);
      return url.includes("nces") ? map : { ...(map as object), elements: [...(map as { elements: object[] }).elements, ...more] };
    });
    return area(id(n));
  };
  const made: Record<string, object[]> = {
    "thousands of places": list(20_000, point("")),
    "thousands of places with one name": list(20_000, point("Library")),
    "parks that zigzag": list(4, (i) => way({ leisure: "park", name: `Park ${i}` }, zigzag(1998, 200 + i * 20))),
    "one park of ten zigzags": [{ type: "relation", id: 9, tags: { leisure: "park", name: "Park" }, members: list(10, (i) => ({ geometry: zigzag(1998, 200 + i).map(spot) })) }],
    "streets that go back and forth": list(8, (j) => way({ highway: "residential" }, list(2000, (i) => (i % 2 ? [1500, 1490 - j] : [-1500, -1500 + j])))),
    "streams that spiral": list(100, (j) => way({ waterway: "stream" }, list(2000, (i) => [Math.cos(i) * (i / 2 + 5) + j / 9, Math.sin(i) * (i / 2 + 5)]))),
  };
  let n = 0;
  for (const [what, more] of Object.entries(made)) {
    const res = await at(++n, more);
    expect([what, res.status, res.headers.get("Cache-Control")]).toEqual([what, 502, "no-store"]);
    expect(await res.json()).toEqual({ error: "unknown" });
  }
  // The next map starts from zero, and a real busy city, with 300 named places, is still fine.
  const city = await at(++n, list(300, point("")));
  expect(city.status).toBe(200);
  expect((await city.json()).places).toHaveLength(300);
}, 60_000);
test("maps: a street map far bigger than a real one is refused, whatever it is made of", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const { area } = await routes();
  const M = 1 / 111195;
  const line = (n: number, id: number, tags: object) => ({ type: "way", id, tags, nodes: Array.from({ length: n }, (_, i) => id * 1e6 + i), geometry: Array.from({ length: n }, (_, i) => ({ lat: 30 + id * M, lon: -95 + (i % 1400) * M })) });
  const huge: Record<string, object[]> = {
    "one lake": [line(200_000, 9, { natural: "water" })],
    "many streets": Array.from({ length: 1000 }, (_, i) => line(200, 9 + i, { highway: "residential" })),
    "short pieces of street": Array.from({ length: 350 }, (_, i) => line(200, 9 + i, { highway: "residential" })),
    "a park of many parts": [{ type: "relation", id: 9, tags: { leisure: "park", name: "Park" }, members: Array.from({ length: 200_000 }, () => ({})) }],
  };
  let n = 0;
  for (const [what, more] of Object.entries(huge)) {
    servers((url, body) => (/fema|nces/.test(url) ? fine(url, body) : { ...(fine(url, body) as object), elements: more }));
    expect([what, (await area(id(++n))).status]).toEqual([what, 502]);
  }
  // Twice as big as the busiest real school measured still works.
  servers((url, body) => (/fema|nces/.test(url) ? fine(url, body) : { ...(fine(url, body) as object), elements: Array.from({ length: 240 }, (_, i) => line(200, 9 + i, { highway: "residential" })) }));
  expect((await area(id(++n))).status).toBe(200);
});
test("maps: a made-up crowd of places can't freeze the plan page on a family's phone", async () => {
  // The school is in the zone, so no walk stays out of it, and the page would look at every single place.
  const M = 1 / 111195;
  const spot = (x: number, y: number) => ({ lat: 30 + y * M, lon: -95 + (x * M) / Math.cos(Math.PI / 6) });
  const ring = (r: number) => [[-r, -r], [-r, r], [r, r], [r, -r], [-r, -r]].map(([x, y]) => [spot(x, y).lon, spot(x, y).lat]);
  const elements = [
    ...Array.from({ length: 31 }, (_, a) => ({ type: "way", id: a + 1, tags: { highway: "residential", name: `Row ${a}` }, nodes: Array.from({ length: 31 }, (_, b) => a * 100 + b + 1), geometry: Array.from({ length: 31 }, (_, b) => spot(b * 100 - 1500, a * 100 - 1500)) })),
    { type: "way", id: 99, tags: { highway: "residential", name: "Line" }, nodes: Array.from({ length: 31 }, (_, a) => a * 100 + 16), geometry: Array.from({ length: 31 }, (_, a) => spot(0, a * 100 - 1500)) },
    ...Array.from({ length: 1000 }, (_, i) => ({ type: "node", id: 1e6 + i, ...spot(((i * 617) % 2800) - 1400, ((i * 349) % 2790) - 1395), tags: { amenity: "library", name: `Library ${i}` } })),
  ];
  servers((url, body) => {
    if (url.includes("nces")) return fine(url, body);
    if (url.includes("fema")) return { features: [{ attributes: { FLD_ZONE: "X", SFHA_TF: "F" }, geometry: { rings: [ring(1700)] } }, { attributes: { FLD_ZONE: "AE", SFHA_TF: "T" }, geometry: { rings: [ring(110)] } }] };
    return { elements, osm3s: {} };
  });
  const { area } = await routes();
  const map = await (await area(id(1))).json();
  expect(map.places).toHaveLength(400);
  // The nearest ones are kept.
  const far = Math.max(...map.places.map((p: { at: number[] }) => Math.hypot(...p.at)));
  expect(far).toBeLessThan(1200);
  const route = await import("../../src/lib/engine/route");
  const { planList } = await import("../../src/lib/engine/plan");
  const net = route.prepare(map);
  let looks = 0;
  // Every look for a walk reads the map's size once.
  Object.defineProperty(net.area, "half", { get: () => (looks++, 1600) });
  // The page says it did not look at them all.
  const first = planList(net);
  expect([first.places.length, first.cut]).toEqual([12, true]);
  expect(looks).toBeGreaterThan(0);
  expect(looks).toBeLessThanOrEqual(2 * 150);
  // Each look takes longer in a bigger map, so there are fewer of them.
  const { edges } = net.area;
  net.area.places = net.area.places.slice(0, 60);
  net.area.edges = [...edges, ...Array(40_000 - edges.length).fill(edges[0])];
  looks = 0;
  const second = planList(net);
  expect([second.places.length, second.cut]).toEqual([12, true]);
  expect(looks).toBeLessThanOrEqual(2 * 30);
  // With every place looked at, it says nothing.
  net.area.edges = edges;
  net.area.places = net.area.places.slice(0, 30);
  expect(planList(net).cut).toBe(false);
});
test("maps: an answer that never ends, or one for another school, is an error", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const { area } = await routes();
  let sent = 0;
  const piece = new Uint8Array(1_000_000).fill(32);
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: { body?: URLSearchParams }) => {
    if (/fema|nces/.test(String(url))) return Response.json(fine(String(url), init?.body?.toString() ?? ""));
    // It gives up by itself after 120 pieces, so the old code fails here and doesn't fill the memory.
    let mine = 0;
    return new Response(new ReadableStream({ pull: (c) => (++sent, ++mine > 120 ? c.close() : c.enqueue(piece)) }));
  }));
  expect(await (await area(id(1))).json()).toEqual({ error: "streets" });
  expect(sent).toBeLessThan(4 * 50); // four servers, each stopped soon after 40 pieces
  servers(() => ({ features: [{ attributes: { NCESSCH: "../../x", NAME: "", STREET: null, CITY: "", STATE: "", LAT: null, LON: null } }] }));
  expect(await (await area(id(2))).json()).toEqual({ error: "schools" });
});

test("search: the extra looks have a limit too, and no look is made twice", async () => {
  servers(() => ({ features: [] }));
  const { find } = await routes();
  await find("q=a+b+c+d+e+f+g+h+i+j+k+l+m");
  const wheres = vi.mocked(fetch).mock.calls.map((c) => String(c[1]!.body));
  expect(new Set(wheres).size).toBe(wheres.length);
  asked = [];
  for (let i = 0; i < 100; i++) await find(`q=Zebras+Quartz+Vortex+Jumbos+Oxford+${i}`, "3.3.3.3");
  // One first look for each search, and at most 120 more.
  expect(asked.length).toBeGreaterThan(100);
  expect(asked.length).toBeLessThanOrEqual(220);
  const last = await find("q=Zebras+Quartz", "3.3.3.3");
  expect(await last.json()).toMatchObject({ schools: [], unfinished: true });
  expect(last.headers.get("Cache-Control")).toBe("no-store");
});

test("logs and answers never hold what was typed or what the other server said", async () => {
  servers(() => ({ error: { message: "SECRET-UPSTREAM /var/task/x" } }));
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const { area, find } = await routes();
  const answers = [await (await find("q=Typedword+Elementary")).text(), await (await area(id(1))).text()];
  expect(log.mock.calls).toEqual([["search failed: schools"], ["map failed: schools"]]);
  for (const text of answers) expect(text).not.toMatch(/SECRET|Typedword|var\/task/i);
});

test("visitors: scrambled, and one home's long addresses count as one", async () => {
  vi.resetModules();
  const { network, visitor } = await import("../../src/lib/limit");
  const who = (ip: string) => visitor(new Request("http://x", { headers: { "x-vercel-forwarded-for": ip } }));
  expect(who("1.2.3.4")).not.toContain("1.2.3.4");
  expect(who("1.2.3.4")).not.toBe(who("1.2.3.5"));
  expect(who("2001:db8:0:1::5")).toBe(who("2001:DB8:0000:0001:ffff:1:2:3"));
  expect(who("2001:db8:0:1::5")).not.toBe(who("2001:db8:0:2::5"));
  expect(network("::ffff:1.2.3.4")).toBe("1.2.3.4");
});

test("headers on every page", async () => {
  const [all] = await config.headers!();
  expect(all.source).toBe("/:path*");
  const had = Object.fromEntries(all.headers.map((h) => [h.key, h.value]));
  for (const rule of ["default-src 'self'", "connect-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'"]) expect(had["Content-Security-Policy"].split("; ")).toContain(rule);
  expect(had).toMatchObject({ "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY", "Referrer-Policy": "strict-origin-when-cross-origin" });
  expect(had["Permissions-Policy"]).toContain("geolocation=(self)");
  expect(config.images?.unoptimized).toBe(true);
});
