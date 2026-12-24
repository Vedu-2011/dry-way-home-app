import { expect, test } from "vitest";
import { letter } from "../../src/lib/copy";
import { cityName, schoolName } from "../../src/lib/format";

/** Real names from the federal list, except where a line says otherwise. */
const shown = (pairs: [string, string][]) => expect(pairs.map(([name]) => [name, schoolName(name)])).toEqual(pairs);

test("El in a Spanish name is not short for Elementary", () => {
  shown([
    ["EL CAMPO H S", "El Campo High School"], ["EL CAMPO MIDDLE", "El Campo Middle"], ["EL DORADO COMMUNITY SCHOOL", "El Dorado Community School"],
    ["EL DORADO EL", "El Dorado Elementary"], ["EL RENO HS", "El Reno High School"], ["EL PUENTE ACADEMY FOR PEACE AND JUSTICE", "El Puente Academy For Peace And Justice"],
    ["EL PASO EARLY LEARNING LANGUAGE ACADEMY", "El Paso Early Learning Language Academy"], ["HARMONY SCHOOL OF SCIENCE - EL PASO", "Harmony School Of Science - El Paso"],
    ["HARMONY SCIENCE ACAD (EL PASO)", "Harmony Science Acad (El Paso)"], ["PREMIER HIGH SCHOOL-EL PASO MESA", "Premier High School-El Paso Mesa"],
    ["PS 262 EL HAJJ MALIK EL SHABAZZ ELEMENTARY SCHOOL", "PS 262 El Hajj Malik El Shabazz Elementary School"],
  ]);
});
test("El that is short for Elementary is still written out", () => {
  shown([
    ["ALCOTT EL", "Alcott Elementary"], ["EL #37", "Elementary #37"], ["EL DAEP", "Elementary DAEP"], ["EL MAGNET AT MILAM EL", "Elementary Magnet At Milam Elementary"],
    ["EL EARLY CHILDHOOD/PK", "Elementary Early Childhood/Pk"], ["BARBERS HILL EL NORTH", "Barbers Hill Elementary North"], ["NEW EL 131", "New Elementary 131"], ["ALVARADO EL-NORTH", "Alvarado Elementary-North"], ["LUEDERS-AVOCA EL/J H", "Lueders-Avoca Elementary/J H"],
    ["T SANCHEZ EL / H OCHOA EL", "T Sanchez Elementary / H Ochoa Elementary"], ["EL DORADO SPRINGS ELEM.", "El Dorado Springs Elementary"],
  ]);
});
test("H S and M S are written out, also in front, but not in a person's or a state's name", () => {
  shown([
    ["LAMAR H S", "Lamar High School"], ["HS FOR LAW ENFORCEMENT AND PUBLIC SAFETY", "High School For Law Enforcement And Public Safety"],
    ["H S AHEAD ACADEMY", "High School Ahead Academy"], ["MS 131", "Middle School 131"], ["LOVELADY J H H S", "Lovelady J H High School"],
    ["H S THOMPSON LEARNING CENTER", "H S Thompson Learning Center"], ["MS SCHOOL FOR MATH AND SCIENCE", "MS School For Math And Science"],
  ]);
});
test("names in capitals get the capitals people write", () => {
  shown([
    ["PHILIP O'BRIEN ELEMENTARY SCHOOL", "Philip O'Brien Elementary School"], ["LOUIS L'AMOUR ELEMENTARY SCHOOL", "Louis L'Amour Elementary School"],
    ["ST. MARY'S ELEMENTARY", "St. Mary's Elementary"], // made up
    ["PS 372 CHILDREN'S SCHOOL (THE)", "PS 372 Children's School (The)"], ["MCDONALD MIDDLE", "McDonald Middle"], ["MCRAE EL", "McRae Elementary"],
    ["PS 108 PHILIP J ABINANTI", "PS 108 Philip J Abinanti"], ["PS/IS 208", "PS/IS 208"], ["SOUTH RICHMOND HIGH SCHOOL IS/PS 25", "South Richmond High School IS/PS 25"], ["JHS 131 ALBERT EINSTEIN", "JHS 131 Albert Einstein"], ["IS THE ALTERNATIVE PROGRAM (TAP)", "Is The Alternative Program (Tap)"],
    ["ASPEN CREEK ES", "Aspen Creek Elementary School"], ["WARD ES EAST", "Ward Elementary School East"],
    ["SOUTH BRONX CLASSICAL CHARTER SCHOOL IV", "South Bronx Classical Charter School IV"], ["EAST CARTER CO. R-II ELEM.", "East Carter Co. R-II Elementary"],
    ["Lincoln Elementary", "Lincoln Elementary"],
  ]);
  expect(cityName({ city: "MCALLEN", state: "TX" })).toBe("McAllen, TX");
  expect(cityName({ city: "MC COOK", state: "NE" })).toBe("Mc Cook, NE");
  expect(cityName({ city: "O'FALLON", state: "MO" })).toBe("O'Fallon, MO");
});

test("the letter says the same thing about the family in both languages", () => {
  const facts = { school: "Alcott Elementary", inZone: 2 as const, total: 10, crossing: 0, avoid: [], date: "x" };
  expect(letter(facts, "en")).toContain("My family walks to and from school.");
  // Not "Mis hijos": a parent may have one child.
  expect(letter(facts, "es")).toContain("Mi familia va y vuelve de la escuela a pie.");
});
