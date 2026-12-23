import { expect, test } from "vitest";
import { schoolWhere } from "../../src/lib/sources";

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
