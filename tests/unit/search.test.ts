import { expect, test, vi } from "vitest";
import { closeWhere, firstToAnswer, oneSlip, readySchools, schoolWhere } from "../../src/lib/sources";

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
test("ready-made schools can be found without any other server", () => {
  expect(readySchools("Bel Aire Napa CA").map((s) => s.id)).toEqual(["062664004012"]);
  expect(readySchools("Nowhere At All")).toHaveLength(5);
});
