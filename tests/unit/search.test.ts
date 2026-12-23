import { expect, test, vi } from "vitest";
import { firstToAnswer, schoolWhere } from "../../src/lib/sources";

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
