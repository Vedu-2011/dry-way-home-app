import { afterEach, expect, test, vi } from "vitest";
import walks from "../../data/walks.json";
import { GET } from "../../src/app/api/schools/route";
import { dotCounts } from "../../src/components/WalkDots";
import { closeWhere, firstToAnswer, oneSlip, readySchools, schoolWhere, searchSchools } from "../../src/lib/sources";

test("a full state name at the end counts as the state", () => {
  expect(schoolWhere("Lincoln Portland Oregon")).toContain("STATE = 'OR'");
  expect(schoolWhere("Highland Albuquerque New Mexico")).toContain("STATE = 'NM'");
  expect(schoolWhere("Garfield Seattle Washington")).toContain("STATE = 'WA'");
});
test("a school named after a state is still a name", () => {
  expect(schoolWhere("George Washington")).toContain("LIKE '%WASHINGTON%'");
  expect(schoolWhere("Washington Elementary Boise")).not.toContain("STATE");
  expect(schoolWhere("Texas")).toContain("LIKE '%TEXAS%'");
});
test("quotes are escaped and too-short searches are refused", () => {
  expect(schoolWhere("O'Brien")).toContain("O''BRIEN");
  expect(schoolWhere("a%")).toBeNull();
});

const after = (ms: number, value: string, ok = true) => () => new Promise<string>((yes, no) => setTimeout(() => (ok ? yes(value) : no(new Error(value))), ms));
test("street servers: the next one is asked only when the last fails or is slow", async () => {
  const third = vi.fn(after(1, "c"));
  expect(await firstToAnswer([after(5, "a"), third], 1000)).toBe("a");
  expect(third).not.toHaveBeenCalled();
  expect(await firstToAnswer([after(1, "a", false), after(1, "b", false), third], 1000)).toBe("c");
  expect(await firstToAnswer([after(200, "a"), after(1, "b")], 10)).toBe("b");
  expect(await firstToAnswer([after(60, "a"), after(1, "b", false)], 10)).toBe("a");
});
test("street servers: when all fail, it is an error", async () => {
  await expect(firstToAnswer([after(1, "a", false), after(30, "b", false), after(1, "c", false)], 10)).rejects.toThrow();
});

test("one slip: a letter wrong, missing, extra, or two swapped, and no more", () => {
  for (const typo of ["CREEKSIDE", "KREEKSIDE", "CREKSIDE", "CREEEKSIDE", "CREEKSDIE", "CREEKSID", "CREEKSIDES"]) expect(oneSlip(typo, "CREEKSIDE")).toBe(true);
  for (const other of ["WALTER", "KOLTERED"]) expect(oneSlip("KOLTER", other)).toBe(false);
  expect(oneSlip("CREEKDISE", "CREEKSIDE")).toBe(false);
});
test("a typo search keeps the other words exact and skips short or common ones", () => {
  const [where, ...rest] = closeWhere(["KREEKSIDE", "ELEMENTARY", "CO"]);
  expect(rest).toEqual([]);
  expect(where).toContain("LIKE '%SIDE%'");
  expect(where).toContain("STATE = 'CO'");
  expect(where).toContain("LIKE '%ELEMENTARY%'");
  expect(closeWhere(["OAK", "ELEMENTARY"])).toEqual([]);
});
const ids = (q: string) => readySchools(q).schools.map((s) => s.id);
test("ready-made schools can be found without any other server", () => {
  expect(ids("Bel Aire Napa CA")).toEqual(["062664004012"]);
  expect(ids("Alcott Elementary Houston")).toEqual(["482364002385"]);
  expect(ids("Anderson Elementary Houston")).toEqual(["482364002388"]);
  expect(ids("Anderson Elementary Tampa Florida")).toEqual(["120087002183"]);
  expect(ids("Emge Elementary O\u2019Fallon")).toEqual(["290837002842"]);
  expect(ids("Fairview HS Montana")).toEqual(["301029000284"]);
  expect(readySchools("Bel Aire Napa").matched).toBe(true);
});
test("ready-made schools: short forms, dots and apostrophes don't hide a school", () => {
  for (const [q, id] of [
    ["Alcott Elem. Houston", "482364002385"], ["Alcott ES Houston", "482364002385"], ["Fairview H.S.", "301029000284"], ["Fairview H S Montana", "301029000284"],
    ["Emge Elementary OFallon", "290837002842"], ["Emge Elementary O'Fallon MO.", "290837002842"],
  ]) expect([q, readySchools(q).matched, ids(q)]).toEqual([q, true, [id]]);
  for (const q of ["Highland H S Albuquerque", "Future Investment MS Tucson", "Sierra Vista ES Arvin", "Meeker Elementary Ames, IA.", "AD Henderson Boca Raton", "A.D. Henderson Boca Raton"])
    expect([q, readySchools(q).matched]).toEqual([q, true]);
});
test("ready-made schools: a state that is wrong is never a match", () => {
  for (const q of ["Fairview HI", "Highland HI", "Alcott Elementary CA"]) expect([q, readySchools(q).matched]).toEqual([q, false]);
  expect(readySchools("Fairview MT").matched).toBe(true);
});
test("the live search knows the short forms too", () => {
  for (const q of ["Fairview H.S. Montana", "Fairview H S Montana"]) expect(schoolWhere(q)).toBe(schoolWhere("Fairview HS Montana"));
  expect(schoolWhere("Lincoln M.S. Portland")).toContain("LIKE '% MIDDLE %'");
  expect(schoolWhere("Alcott Elem. Houston")).toContain("LIKE '% ELEMENTARY'");
  expect(schoolWhere("Alcott Houston TX.")).toContain("STATE = 'TX'");
});
test("when no ready-made school fits, it says so and puts the nearest ones first", () => {
  const { schools, matched } = readySchools("Kolter Elementary Houston");
  expect(matched).toBe(false);
  expect(schools).toHaveLength(5);
  expect(schools.slice(0, 2).every((s) => s.city === "HOUSTON")).toBe(true);
});

/** A pretend federal list. `reply` gets the search and gives back rows, or throws. */
const row = (NCESSCH: string, NAME: string, CITY: string, STATE: string) => ({ attributes: { NCESSCH, NAME, STREET: null, CITY, STATE, LAT: 40, LON: -100 } });
function list(reply: (where: string, typo: boolean) => unknown[]) {
  const asked: string[] = [];
  vi.stubGlobal("fetch", vi.fn(async (_url: string, init: { body: URLSearchParams }) => {
    const where = init.body.get("where")!;
    asked.push(where);
    return Response.json({ features: reply(where, String(_url).includes("resultRecordCount=2000")) });
  }));
  return asked;
}
const fail = () => {
  throw new Error("slow");
};
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
const get = (q: string) => GET(new Request(`http://x/api/schools?q=${encodeURIComponent(q)}`));

test("search: an exact match asks once and is kept", async () => {
  const asked = list(() => [row("1", "Creekside Elementary", "Boulder", "CO")]);
  const res = await get("Creekside Boulder");
  expect(asked).toHaveLength(1);
  expect(res.headers.get("Cache-Control")).toContain("s-maxage");
  expect(await res.json()).toMatchObject({ loose: false, schools: [{ id: "1" }] });
});
test("search: a typo finds the near name, says close, and drops names that only share half a word", async () => {
  list((_, typo) => (typo ? [row("1", "Creekside Elementary", "Boulder", "CO"), row("2", "Lakeside Elementary", "Boulder", "CO")] : []));
  const found = await searchSchools("Kreekside Boulder");
  expect(found).toEqual({ schools: [expect.objectContaining({ id: "1" })], loose: false, close: true });
});
test("search: when the look for typos fails, the shorter search still runs and nothing is kept", async () => {
  list((where, typo) => (typo ? fail() : where.includes("BELLAIRE") ? [] : [row("3", "Kolter Elementary", "Houston", "TX")]));
  const res = await get("Kolter Bellaire");
  expect(res.status).toBe(200);
  expect(res.headers.get("Cache-Control")).toBe("no-store");
  expect(await res.json()).toMatchObject({ loose: true, schools: [{ id: "3" }] });
  list((_, typo) => (typo ? fail() : []));
  const empty = await get("Kolter Bellaire");
  expect(empty.headers.get("Cache-Control")).toBe("no-store");
  expect(await empty.json()).toMatchObject({ schools: [], unfinished: true });
});
test("search: once the full search has answered, a failed shorter one is not the list being down", async () => {
  list((where, typo) => (typo || where.includes("BELLAIRE") ? [] : fail()));
  expect(await searchSchools("Kolter Bellaire")).toEqual({ schools: [], loose: false, partial: true });
  // The page must be able to tell "none" from "I couldn't finish looking".
  expect(await (await get("Kolter Bellaire")).json()).toMatchObject({ schools: [], unfinished: true });
  list(() => []);
  expect(await (await get("Kolter Bellaire")).json()).not.toHaveProperty("unfinished");
});
test("search: the look for typos leaves time for the shorter search", async () => {
  const limits: number[] = [];
  vi.spyOn(AbortSignal, "timeout").mockImplementation((ms) => (limits.push(ms), new AbortController().signal));
  const now = Date.now();
  let passed = 0;
  vi.spyOn(Date, "now").mockImplementation(() => now + passed);
  list((_, typo) => ((passed += typo ? 0 : 7000), []));
  await searchSchools("Kolter Bellaire");
  expect(limits).toHaveLength(4); // the full search, one look for each word, the shorter search
  expect(limits[0]).toBe(9000);
  expect(limits.slice(1, -1).every((ms) => ms === 1500)).toBe(true); // 13 s less 7 s used and 4.5 s kept back
  expect(limits.at(-1)).toBe(6000);
});
test("search: when the list itself is down, it is an error", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  list(fail);
  const res = await get("Alcott Elementary Houston");
  expect(res.status).toBe(502);
  expect(await res.json()).toMatchObject({ error: "schools", matched: true, schools: [{ id: "482364002385" }] });
});

test("the chart draws every school once, under the right mark", () => {
  const counts = Object.fromEntries(dotCounts(walks));
  expect(counts).toEqual({ none: walks.noneFound, unsure: walks.crossCannotTell, around: walks.dryFound.k, out: walks.crosses.n - walks.crosses.k, left: walks.noCorner + walks.cannotTell });
  expect(counts.none + counts.unsure + counts.around).toBe(walks.crosses.k);
  expect(Object.values(counts).reduce((a, b) => a + b)).toBe(walks.read);
});
