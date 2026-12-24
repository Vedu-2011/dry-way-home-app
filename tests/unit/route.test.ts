import { describe, expect, it } from "vitest";
import { cornerMarks, cornersNearby, exampleStart, gapsNearby, meetingSpots, prepare, streetsToAvoid } from "@/lib/engine/route";
import { planPlaces } from "@/lib/engine/plan";
import type { Answer, Pt } from "@/lib/types";
import { ask, fema, rect, street, thing, world } from "./world";

/*
 * Every case is a small town you can sketch on graph paper. The school is at 0,0 and units are meters.
 * Main St runs from the start (800,0) to the school. North Rd is the way round: up 200, across, down 200.
 */
const START: Pt = [800, 0];
const main = street("Main St", [0, 0], [800, 0]);
const north = street("North Rd", [0, 0], [0, 200], [800, 200], [800, 0]);
const creek = rect(300, -50, 400, 50); // 100 m of Main St, not North Rd
const river = rect(300, -3000, 400, 3000); // cuts the whole town in two
const bridgeTags = { name: "River Bridge", bridge: "yes" };

const names = (r: Answer["usual"]) => r?.pieces.map((p) => p.name);
const near = (n: number | undefined, want: number) => {
  expect(n).toBeDefined();
  expect(Math.abs(n! - want)).toBeLessThan(0.6);
};

describe("no zone in the way", () => {
  it("1. straight street, no zones: usual walk is 800 m and dry", () => {
    const a = ask(world([main]), START);
    expect(a.kind).toBe("usual-dry");
    near(a.usual?.length, 800);
    expect(a.usual?.wetLength).toBe(0);
    expect(a.usual?.cut).toBeNull();
  });
  it("2. a zone beside the street does not count", () => {
    expect(ask(world([main], { zones: [rect(300, 10, 400, 60)] }), START).kind).toBe("usual-dry");
  });
  it("3. two ways, no zones: takes the shorter one", () => {
    const a = ask(world([main, north]), START);
    near(a.usual?.length, 800);
    expect(names(a.usual)).toEqual(["Main St"]);
  });
  it("4. a hole in the zone is dry ground: only the 50 m rim is wet", () => {
    const flat = fema("X", false, rect(-3000, -3000, 3000, 3000));
    const donut = fema("AE", true, rect(200, -300, 600, 300), rect(250, -20, 550, 20));
    const a = ask(world([main], { raw: [flat, donut] }), [540, 0]);
    near(a.usual?.wetLength, 50);
    near(a.usual?.cut?.along, 290);
  });
});

describe("zone across the usual walk", () => {
  it("5. dry way round exists: 100 m wet, dry way is 1200 m", () => {
    const a = ask(world([main, north], { zones: [creek] }), START);
    expect(a.kind).toBe("dry-found");
    near(a.usual?.wetLength, 100);
    near(a.dry?.length, 1200);
    expect(a.dry?.wetLength).toBe(0);
    expect(names(a.dry)).toEqual(["North Rd"]);
  });
  it("6. the walk meets the zone 400 m from the start", () => {
    const a = ask(world([main, north], { zones: [creek] }), START);
    near(a.usual?.cut?.along, 400);
    near(a.usual?.cut?.at[0], 400);
  });
  it("7. only one street: none found", () => {
    const a = ask(world([main], { zones: [creek] }), START);
    expect(a.kind).toBe("none");
    expect(a.reason).toBeNull();
    expect(a.dry).toBeNull();
  });
  it("8. both ways wet: none found, and the shorter one is shown as usual", () => {
    const a = ask(world([main, north], { zones: [river] }), START);
    expect(a.kind).toBe("none");
    near(a.usual?.length, 800);
  });
  it("9. two dry ways round: picks the shorter", () => {
    const south = street("South Rd", [0, 0], [0, -100], [800, -100], [800, 0]);
    const a = ask(world([main, north, south], { zones: [creek] }), START);
    expect(names(a.dry)).toEqual(["South Rd"]);
    near(a.dry?.length, 1000);
  });
  it("10. two separate zones on one street add up", () => {
    const a = ask(world([main], { zones: [rect(200, -9, 250, 9), rect(500, -9, 580, 9)] }), START);
    near(a.usual?.wetLength, 130);
    near(a.usual?.cut?.along, 220);
  });
  it("11. two zones that touch are one wet stretch", () => {
    const a = ask(world([main], { zones: [rect(200, -9, 300, 9), rect(300, -9, 400, 9)] }), START);
    near(a.usual?.wetLength, 200);
    expect(a.usual?.pieces.filter((p) => p.cls === 1)).toHaveLength(1);
  });
  it("12. a zone only 2 m wide still counts", () => {
    const a = ask(world([main], { zones: [rect(300, -20, 302, 20)] }), START);
    expect(a.kind).toBe("none");
    near(a.usual?.wetLength, 2);
  });
  it("13. a slanted zone edge is cut in the right place", () => {
    // triangle: at y=0 it covers x from 300 to 400
    const a = ask(world([main], { zones: [[[300, 0.0001], [350, -50], [400, 0.0001], [350, 50]]] }), START);
    near(a.usual?.wetLength, 100);
  });
});

describe("bridges", () => {
  const west = street("Main St", [0, 0], [300, 0]);
  const east = street("Main St", [400, 0], [800, 0]);
  it("14. the only way is a bridge above the zone: can't tell", () => {
    const a = ask(world([west, { pts: [[300, 0], [400, 0]], tags: bridgeTags }, east], { zones: [river] }), START);
    expect(a.kind).toBe("unknown");
    expect(a.reason).toBe("bridge");
    expect(a.usual?.wetLength).toBe(0);
    near(a.maybe?.length, 800);
  });
  it("15. a bridge over dry ground is just a street", () => {
    expect(ask(world([west, { pts: [[300, 0], [400, 0]], tags: bridgeTags }, east]), START).kind).toBe("usual-dry");
  });
  it("16. river with one crossing: wet street is usual, far bridge is the maybe", () => {
    const up = street("North Rd", [0, 0], [0, 200], [300, 200]);
    const down = street("North Rd", [400, 200], [800, 200], [800, 0]);
    const a = ask(world([main, up, { pts: [[300, 200], [400, 200]], tags: bridgeTags }, down], { zones: [river] }), START);
    expect(a.kind).toBe("unknown");
    expect(a.reason).toBe("bridge");
    near(a.usual?.wetLength, 100);
    near(a.maybe?.length, 1200);
  });
  it("17. a longer dry way beats a bridge", () => {
    const a = ask(world([west, { pts: [[300, 0], [400, 0]], tags: bridgeTags }, east, north], { zones: [creek] }), START);
    expect(a.kind).toBe("dry-found");
    expect(names(a.dry)).toEqual(["North Rd"]);
  });
  it("18. approaches in the zone keep the bridge from helping", () => {
    const a = ask(world([west, { pts: [[300, 0], [400, 0]], tags: bridgeTags }, east], { zones: [rect(250, -3000, 450, 3000)] }), START);
    expect(a.kind).toBe("none");
    near(a.usual?.wetLength, 100);
  });
  it("19. boardwalks and low-water crossings are not bridges", () => {
    for (const bridge of ["boardwalk", "low_water_crossing"]) {
      const a = ask(world([west, { pts: [[300, 0], [400, 0]], tags: { bridge } }, east], { zones: [river] }), START);
      expect(a.kind).toBe("none");
    }
  });
  it("20. a street passing under another does not connect to it", () => {
    // Overpass Rd crosses Main St at 600,0 without a shared point, then reaches the school the long way
    const over: Pt[] = [[600, 200], [600, -200], [0, -200], [0, 0]];
    const a = ask(world([main, { pts: over, tags: { name: "Overpass Rd", bridge: "yes" } }], { zones: [creek] }), START);
    expect(a.kind).toBe("none");
  });
});

describe("where FEMA has no answer", () => {
  const eastOnly = fema("X", false, rect(400, -3000, 3000, 3000));
  const westOnly = fema("X", false, rect(-3000, -3000, 300, 3000));
  it("21. nothing mapped at all: can't tell, never dry", () => {
    const a = ask(world([main], { raw: [] }), START);
    expect(a.kind).toBe("unknown");
    expect(a.reason).toBe("unmapped");
  });
  it("22. a gap in the flood map: can't tell", () => {
    const a = ask(world([main], { raw: [eastOnly, westOnly] }), START);
    expect(a.kind).toBe("unknown");
    expect(a.usual?.wetLength).toBe(0);
    near(a.usual?.pieces.find((p) => p.cls === 3)?.length, 100);
  });
  it("23. zone D means undetermined, so it is a gap too", () => {
    const a = ask(world([main], { raw: [eastOnly, westOnly, fema("D", false, rect(300, -3000, 400, 3000))] }), START);
    expect(a.reason).toBe("unmapped");
  });
  it("24. a mapped dry way beats the gap", () => {
    const patch = fema("X", false, rect(300, 100, 400, 3000));
    const a = ask(world([main, north], { raw: [eastOnly, westOnly, patch] }), START);
    expect(a.kind).toBe("dry-found");
    near(a.dry?.length, 1200);
  });
  it("25. a hairline gap between two FEMA shapes is not a hole in the map", () => {
    const a = ask(world([main], { raw: [fema("X", false, rect(-3000, -3000, 300, 3000)), fema("X", false, rect(300.5, -3000, 3000, 3000))] }), START);
    expect(a.kind).toBe("usual-dry");
  });
  it("26. wet street one way, gap the other: can't tell", () => {
    const base = fema("X", false, rect(-3000, -3000, 3000, 100));
    const a = ask(world([main, north], { raw: [base, fema("AE", true, creek)] }), START);
    expect(a.kind).toBe("unknown");
    expect(a.reason).toBe("unmapped");
  });
});

describe("school or start in the zone", () => {
  it("27. school in the zone: none, and says why", () => {
    const a = ask(world([main, north], { zones: [rect(-100, -100, 100, 100)] }), START);
    expect(a.kind).toBe("none");
    expect(a.reason).toBe("school-in-zone");
  });
  it("28. start in the zone: none, and says why", () => {
    const a = ask(world([main, north], { zones: [rect(700, -100, 900, 100)] }), START);
    expect(a.kind).toBe("none");
    expect(a.reason).toBe("start-in-zone");
    near(a.usual?.cut?.along, 0);
  });
});

describe("paths that do not join up", () => {
  it("29. two streets with a gap: can't tell", () => {
    const a = ask(world([street("Main St", [0, 0], [300, 0]), street("Far St", [600, 0], [800, 0])]), START);
    expect(a.kind).toBe("unknown");
    expect(a.reason).toBe("not-connected");
  });
  it("30. start far from any street", () => {
    expect(ask(world([main]), [800, 151]).reason).toBe("no-path-near-start");
    expect(ask(world([main]), [800, 149]).kind).toBe("usual-dry");
  });
  it("31. school far from any street", () => {
    expect(ask(world([street("Far St", [400, 0], [800, 0])]), START).reason).toBe("no-path-near-school");
  });
  it("32. no streets at all", () => {
    expect(ask(world([]), START).kind).toBe("unknown");
  });
  it("33. start outside the map square", () => {
    expect(ask(world([main]), [1601, 0]).reason).toBe("outside-map");
  });
  it("34. a cut-off footpath next to the start does not hide the real street", () => {
    const stub = { pts: [[790, 12], [810, 12]] as Pt[], tags: { highway: "footway" } };
    const a = ask(world([main, stub]), [800, 10]);
    expect(a.kind).toBe("usual-dry");
    near(a.usual?.length, 810);
  });
  it("35. start in the middle of a block on the same street as the school", () => {
    const a = ask(world([street("Main St", [-50, 0], [900, 0])]), [430, 0]);
    near(a.usual?.length, 430);
  });
});

describe("what counts as walkable", () => {
  const block = (tags: Record<string, string>) => ask(world([{ pts: [[0, 0], [800, 0]], tags }]), START).kind;
  it("36. leaves out freeways, private roads, fords and no-walking roads", () => {
    for (const tags of [{ highway: "motorway" }, { access: "private" }, { foot: "no" }, { ford: "yes" }, { highway: "trunk" }] as Record<string, string>[])
      expect(block(tags)).toBe("unknown");
  });
  it("37. keeps footpaths, steps and private roads that allow walking", () => {
    for (const tags of [{ highway: "footway" }, { highway: "steps" }, { access: "private", foot: "yes" }, { highway: "trunk", sidewalk: "both" }] as Record<string, string>[])
      expect(block(tags)).toBe("usual-dry");
  });
});

describe("the plan helpers", () => {
  it("38. streets to avoid: the usual walk first, then others near the school", () => {
    const net = prepare(world([main, north, street("Creek Ln", [350, -40], [350, 40])], { zones: [creek] }));
    const a = ask(net.area, START);
    expect(streetsToAvoid(net, a.usual)).toEqual(["Main St", "Creek Ln"]);
  });
  it("39. meeting spots leave out places in the zone and sort by dry walk", () => {
    const nodes: { at: Pt; tags: Record<string, string> }[] = [
      { at: [350, 10] as Pt, tags: { amenity: "library", name: "Wet Library" } },
      { at: [780, 190] as Pt, tags: { amenity: "library", name: "Far Library" } },
      { at: [10, 195] as Pt, tags: { leisure: "park", name: "Near Park" } },
    ];
    const spots = meetingSpots(prepare(world([main, north], { zones: [creek], nodes })));
    expect(spots.map((s) => s.name)).toEqual(["Near Park", "Far Library"]);
    near(spots[0].walk!, 215); // 200 up, 10 across, 5 off the street
  });
  it("39b. a place reached dry only by the way round is marked, so the plan never fills it in", () => {
    const nodes = [
      { at: [780, 5] as Pt, tags: { amenity: "library", name: "Past The Creek" } },
      { at: [200, 5] as Pt, tags: { amenity: "library", name: "This Side" } },
    ];
    const spots = planPlaces(prepare(world([main, north], { zones: [creek], nodes })));
    expect(spots.find((s) => s.name === "Past The Creek")).toMatchObject({ clear: false });
    expect(spots.find((s) => s.name === "Past The Creek")!.walk).not.toBeNull();
    expect(spots.find((s) => s.name === "This Side")).toMatchObject({ clear: true });
  });
  it("40. a place that no dry walk reaches has no walking distance", () => {
    const nodes = [{ at: [700, 10] as Pt, tags: { amenity: "library", name: "Other Side" } }];
    expect(meetingSpots(prepare(world([main], { zones: [river], nodes })))[0].walk).toBeNull();
  });
  it("41. example start and corner count: corners past the creek cross it", () => {
    const side = [100, 500, 700].map((x) => street("Side " + x, [x, 0], [x, 80]));
    const town = world([street("Main St", [0, 0], [100, 0], [500, 0], [700, 0], [800, 0]), ...side], { zones: [creek] });
    const net = prepare(town);
    expect(cornersNearby(net)).toEqual({ total: 3, crossing: 2, around: 0 });
    expect(cornerMarks(net).map((m) => [Math.round(m.at[0]), m.kind])).toEqual([[100, "clear"], [500, "cross"], [700, "cross"]]);
    const ex = exampleStart(net)!;
    expect(ex.picked).toBe("crossing");
    near(ex.at[0], 700);
  });
  it("42. a dry walk of the same length never hides that the usual walk is wet", () => {
    const tie = street("Tie Rd", [0, 0], [0, 2], [800, 2], [800, 0]); // 804 m, against 800 m on Main St
    const a = ask(world([main, tie], { zones: [rect(300, -50, 400, 1)] }), START);
    expect(a.kind).toBe("dry-found");
    expect(new Set(names(a.usual))).toEqual(new Set(["Main St"]));
    near(a.dry?.length, 804);
  });
  it("43. the mirror image of a town gives the mirror image of the answer", () => {
    const flip = (pts: Pt[]) => pts.map(([x, y]): Pt => [-x, y]);
    const a = ask(world([main, north], { zones: [creek] }), START);
    const b = ask(world([main, north].map((w) => ({ ...w, pts: flip(w.pts) })), { zones: [flip(creek)] }), [-800, 0]);
    expect(b.kind).toBe(a.kind);
    near(b.usual?.wetLength, a.usual!.wetLength);
    near(b.dry?.length, a.dry!.length);
  });
});

describe("messy real-world data", () => {
  const low = fema("X", false, rect(-3000, -3000, 3000, 3000));
  it("44. an A or V zone counts even when FEMA left its high-risk flag empty or wrong", () => {
    for (const zone of ["A", "AE", "VE"]) for (const flag of [null, false]) {
      expect(ask(world([main], { raw: [low, fema(zone, flag, creek)] }), START).kind).toBe("none");
    }
  });
  it("45. low-risk ground with an empty flag is not called dry", () => {
    expect(ask(world([main], { raw: [fema("X", null, rect(-3000, -3000, 3000, 3000))] }), START).kind).toBe("unknown");
  });
  it("46. a small unmapped pocket across the street: can't tell", () => {
    const pocket = fema("X", false, rect(-3000, -3000, 3000, 3000), rect(300, -20, 340, 20));
    const net = prepare(world([main], { raw: [pocket] }));
    expect(ask(net.area, START).kind).toBe("unknown");
    expect(gapsNearby(net)).toBe(true);
    expect(gapsNearby(prepare(world([main])))).toBe(false);
  });
  it("47. a start across a creek, freeway or tracks does not jump over it", () => {
    for (const tags of [{ waterway: "stream" }, { highway: "motorway" }, { railway: "rail" }] as Record<string, string>[]) {
      const a = ask(world([main, thing(tags, [-1000, 40], [1000, 40])]), [400, 80]);
      expect(a.kind).toBe("unknown");
      expect(a.reason).toBe("no-path-near-start");
    }
    expect(ask(world([main]), [400, 80]).kind).toBe("usual-dry");
  });
  it("48. a locked gate or a ford in the street stops the walk there", () => {
    const gated = street("Main St", [0, 0], [400, 0], [800, 0]);
    for (const tags of [{ barrier: "gate", access: "private" }, { ford: "yes" }] as Record<string, string>[]) {
      const a = ask(world([gated, north], { nodes: [{ at: [400, 0], tags }] }), START);
      near(a.usual?.length, 1200);
      expect(names(a.usual)).toEqual(["North Rd"]);
    }
    near(ask(world([gated, north], { nodes: [{ at: [400, 0], tags: { barrier: "gate", foot: "yes", access: "private" } }] }), START).usual?.length, 800);
  });
  it("49. streets tagged flood-prone or military are left out", () => {
    for (const tags of [{ flood_prone: "yes" }, { access: "military" }] as Record<string, string>[]) {
      near(ask(world([{ pts: main.pts, tags: { name: "Main St", ...tags } }, north]), START).usual?.length, 1200);
    }
  });
  it("50. a meeting spot goes if any part of its outline is in a zone", () => {
    const hall = (name: string, x: number) => thing({ amenity: "library", name }, ...rect(x, 10, x + 100, 60), [x, 10]);
    const spots = meetingSpots(prepare(world([main, hall("Touches", 220), hall("Clear", 100)], { zones: [creek] })));
    expect(spots.map((s) => s.name)).toEqual(["Clear"]);
  });
  it("51. the school is never its own fallback spot", () => {
    const nodes = ["Test Elementary School", "Other Elementary School"].map((name, i) => ({ at: [100 + i * 300, 10] as Pt, tags: { amenity: "school", name } }));
    expect(meetingSpots(prepare(world([main], { nodes }))).map((s) => s.name)).toEqual(["Other Elementary School"]);
  });
  it("52. a footpath island beside the school does not hide the street behind it", () => {
    const island = { pts: [[-20, 20], [20, 20]] as Pt[], tags: { highway: "footway" } };
    const road = street("Back Rd", [-600, 120], ...Array.from({ length: 12 }, (_, i): Pt => [i * 60, 120]), [800, 120], [800, 0]);
    const more = Array.from({ length: 12 }, (_, i) => street("Side " + i, ...Array.from({ length: 12 }, (_, j): Pt => [i * 60, 120 + j * 40])));
    const town = world([island, road, ...more]);
    const a = ask(town, START);
    expect(a.kind).toBe("usual-dry");
    // 120 up, 800 across, 120 down, a little less for leaving the school at a slant
    expect(a.usual!.length).toBeGreaterThan(950);
    expect(a.usual!.length).toBeLessThan(1040);
    expect(cornersNearby(prepare(town)).total).toBeGreaterThan(5);
  });
  it("53. a start on a street follows it, and never cuts across to a street the zone misses", () => {
    // Low Rd dips into the zone 100 m from the start. High Rd runs 50 m away and joins it past the zone.
    const low = street("Low Rd", [800, 0], [400, 0], [0, 0]);
    const high = street("High Rd", [900, 50], [800, 50], [400, 50], [400, 0]);
    const a = ask(world([low, high], { zones: [rect(600, -20, 700, 20)] }), START);
    expect(a.kind).toBe("none");
    expect(a.usual!.wetLength).toBeGreaterThan(90);
  });
});
