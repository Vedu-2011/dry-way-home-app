import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { placeNote } from "@/lib/copy";
import { planList, planPlaces, planStreets, suggested } from "@/lib/engine/plan";
import { answer, exampleStart, meetingSpots, prepare } from "@/lib/engine/route";
import { WET, type Area, type Pt } from "@/lib/types";
import { rect, street, world } from "./world";

/* Same small towns as route.test.ts: the school is at 0,0 and Main St crosses the creek at 300 to 400 m. */
const main = street("Main St", [0, 0], [800, 0]);
const north = street("North Rd", [0, 0], [0, 200], [800, 200], [800, 0]);
const creek = rect(300, -50, 400, 50);
const river = rect(300, -3000, 400, 3000);
const spot = (name: string, at: Pt, tags: Record<string, string> = { amenity: "library" }) => ({ at, tags: { ...tags, name } });
const places = (ways: Parameters<typeof world>[0], o: Parameters<typeof world>[1]) => planPlaces(prepare(world(ways, o)));

describe("the places a plan fills in", () => {
  it("leaves out a place whose shortest walk crosses the zone, even when a way around exists", () => {
    const all = places([main, north], { zones: [creek], nodes: [spot("Across", [750, 5]), spot("Church", [5, 190], { amenity: "place_of_worship" })] });
    const across = all.find((p) => p.name === "Across")!;
    expect(across.clear).toBe(false);
    expect(Math.abs(across.usual!.wetLength - 100)).toBeLessThan(1);
    expect(across.walk).toBeGreaterThan(1100); // the way around, 200 up and 200 down
    expect(suggested(all).map((p) => p.name)).toEqual(["Church"]);
  });
  it("fills in nothing when every shortest walk crosses", () => {
    expect(suggested(places([main, north], { zones: [creek], nodes: [spot("Across", [750, 5])] }))).toEqual([]);
  });
  it("never fills in a park, and puts places open to all first", () => {
    const all = places([main], { nodes: [spot("Park", [50, 5], { leisure: "park" }), spot("Chapel", [140, 5], { amenity: "place_of_worship" }), spot("Library", [600, 5])] });
    expect(suggested(all).map((p) => p.name)).toEqual(["Library", "Chapel"]);
  });
  it("looks past the first 12 places before it gives up, and keeps what it finds in the menu", () => {
    // Twelve chapels just past the creek have a way around that is shorter than the walk to the hall down South Rd.
    const south = street("South Rd", [0, 0], [0, -1500]);
    const chapels = Array.from({ length: 12 }, (_, i) => spot("Chapel " + i, [465 + i * 5, 6], { amenity: "place_of_worship" }));
    const short = street("Short Rd", [0, 0], [0, 80], [450, 80], [450, 0]);
    const all = places([street("Main St", [0, 0], [450, 0], [800, 0]), short, south], { zones: [creek], nodes: [...chapels, spot("Hall", [5, -1450], { amenity: "townhall" })] });
    expect(all.slice(0, 12).every((p) => !p.clear)).toBe(true);
    expect(all).toHaveLength(13);
    expect(suggested(all).map((p) => p.name)).toEqual(["Hall"]);
  });
  it("does not fill in a place reached over a bridge", () => {
    const bridge = [street("Main St", [0, 0], [290, 0]), { pts: [[290, 0], [410, 0]] as Pt[], tags: { name: "River Bridge", bridge: "yes" } }, street("Main St", [410, 0], [800, 0])];
    const all = places(bridge, { zones: [river], nodes: [spot("Across", [700, 5])] });
    expect(suggested(all)).toEqual([]);
    expect(placeNote(all[0], "en")).toContain("bridge over the zone");
    expect(placeNote(all[0], "es")).toContain("puente sobre la zona");
  });
});

describe("what the plan says about a place a person picks", () => {
  const [across] = places([main, north], { zones: [creek], nodes: [spot("Across", [750, 5])] });
  it("gives the feet in the zone and says which walk the other distance is", () => {
    expect(placeNote(across, "en")).toMatch(/shortest walk there has 330 ft in the flood zone.*way around is 0\.\d\d mi/);
    expect(placeNote(across, "es")).toMatch(/camino más corto hasta allí tiene 330 pies en la zona de inundación.*otro camino.*0\.\d\d millas/);
  });
  it("says so when there is no way around", () => {
    const [cut] = places([main], { zones: [river], nodes: [spot("Across", [750, 5])] });
    expect(placeNote(cut, "en")).toMatch(/330 ft in the flood zone.*no walk there that stays out/);
    expect(placeNote(cut, "es")).toMatch(/330 pies en la zona de inundación.*no encontré/);
  });
  it("gives the same way around as the walk page does", () => {
    const net = prepare(world([main, north], { zones: [creek], nodes: [spot("Across", [750, 5])] }));
    expect(across.walk).toBe(answer(net, [750, 5]).dry!.length);
  });
  it("names both a bridge and unmapped ground, and never calls unmapped ground the zone", () => {
    const piece = (cls: 0 | 2 | 3) => ({ pts: [[0, 0], [1, 0]] as Pt[], cls, name: null, length: 1 });
    const mixed = { ...across, walk: 900, usual: { ...across.usual!, wetLength: 0, pieces: [piece(2), piece(3)] } };
    expect(placeNote(mixed, "en")).toMatch(/bridge over the zone.*FEMA hasn’t mapped/);
    expect(placeNote(mixed, "es")).toMatch(/puente sobre la zona.*sin mapa de FEMA/);
    const gap = { ...mixed, usual: { ...mixed.usual, pieces: [piece(3)] } };
    expect(placeNote(gap, "en")).toMatch(/hasn’t mapped\. The way that avoids it is/);
    expect(placeNote(gap, "es")).toMatch(/sin mapa de FEMA\. El camino que evita esa parte mide/);
  });
  it("a clear walk still carries the warning, and nothing is called safe", () => {
    const [clear] = places([main], { nodes: [spot("Library", [600, 5])] });
    expect(placeNote(clear, "en")).toContain("It can still flood.");
    expect(placeNote(clear, "es")).toContain("También se puede inundar.");
    for (const p of [clear, across]) for (const l of ["en", "es"] as const) expect(placeNote(p, l)).not.toMatch(/\bsafe|segur/i);
  });
});

describe("the streets a plan lists", () => {
  // Eight side streets in the zone would push North Rd, which the way around uses, off a list of six.
  const sides = Array.from({ length: 8 }, (_, i) => street(`Creek Ln ${i}`, [305 + i * 10, -48], [305 + i * 10, 48]));
  const pond = rect(-3, 120, 3, 124.5); // too small to matter to the ways that go round by Far Rd
  const far = street("Far Rd", [0, 0], [-60, 0], [-60, 200], [0, 200]);
  it("always shows a street the other way uses", () => {
    const net = prepare(world([main, north, far, ...sides], { zones: [creek, pond] }));
    const r = answer(net, [800, 0]);
    expect(r.kind).toBe("dry-found");
    const list = planStreets(net, r);
    expect(list.shown.slice(0, 2)).toEqual(["Main St", "North Rd"]);
    expect(list.shared).toEqual(["North Rd"]);
    expect(list.shown.length + list.more).toBe(10);
  });
  it("shows one whose wet part is more than a half mile from the school", () => {
    const long = street("North Rd", [0, 0], [0, 200], [800, 200], [1500, 200]);
    const link = street("Link", [800, 200], [800, 0]);
    const net = prepare(world([main, long, link], { zones: [creek, rect(1200, 150, 1300, 250)] }));
    expect(planStreets(net, answer(net, [800, 0])).shown).toContain("North Rd");
  });
  it("does the same when the usual walk stays out", () => {
    const net = prepare(world([north, ...sides], { zones: [creek, rect(790, 20, 810, 40)] }));
    const r = answer(net, [600, 200]);
    expect(r.kind).toBe("usual-dry");
    expect(planStreets(net, r).shared).toEqual(["North Rd"]);
  });
});

describe("every ready-made school", () => {
  const files = readdirSync("public/areas").filter((f) => /^\d+\.json$/.test(f));
  it("has 50 maps", () => expect(files).toHaveLength(50));
  it.each(files)("%s: no filled-in place whose shortest walk crosses, no used street left out", (f) => {
    const area = JSON.parse(readFileSync(`public/areas/${f}`, "utf8")) as Area;
    const net = prepare(area);
    const { places: all, cut } = planList(net);
    expect(cut).toBe(false);
    for (const p of suggested(all)) expect(answer(net, p.at).kind, p.name).toBe("usual-dry");
    // The other distance is the walk page's own, and "no walk" is said only when it finds none.
    for (const p of all) {
      const a = answer(net, p.at);
      expect(p.walk, p.name).toBe((a.kind === "usual-dry" ? a.usual : a.dry)?.length ?? null);
    }
    // "I found no other indoor place" has to be true of the whole map.
    if (suggested(all).length < 2) {
      const clear = new Set(meetingSpots(net).filter((p) => p.kind !== "park" && answer(net, p.at).kind === "usual-dry").map((p) => p.name));
      expect(suggested(all)).toHaveLength(clear.size);
    }
    const r = answer(net, exampleStart(net)?.at ?? [400, 0]);
    const wet = new Set(area.edges.filter((e) => e[2] === WET).map((e) => area.ways[e[3]].name));
    const { shown } = planStreets(net, r);
    for (const w of [r.usual, r.dry, r.maybe]) for (const p of w?.pieces ?? []) if (p.name && wet.has(p.name)) expect(shown).toContain(p.name);
  });
});
