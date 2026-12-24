import type { School } from "./types";

const FT = 3.28084;
const MI = 1609.344;

export type Lang = "en" | "es";

/** Feet up to a quarter mile, then miles. Rounded, because the map is not exact to the foot. */
export function distance(m: number, lang: Lang = "en") {
  const ft = m * FT;
  if (ft < 1320) return `${Math.max(10, Math.round(ft / 10) * 10).toLocaleString("en-US")} ${lang === "es" ? "pies" : "ft"}`;
  return `${(m / MI).toFixed(2)} ${lang === "es" ? "millas" : "mi"}`;
}
export const feet = (m: number) => Math.round((m * FT) / 10) * 10;

/** First letters in capitals: "O'FALLON" is O'Fallon, "MCALLEN" is McAllen, and "ST. MARY'S" is St. Mary's. */
const capitals = (text: string) =>
  text.toLowerCase().replace(/(^|[\s\-/(.&])([a-z]')?([a-z])/g, (_, a, b = "", c) => a + b.toUpperCase() + c.toUpperCase()).replace(/\bMc[a-z](?=[a-z]{2})/g, (w) => `Mc${w[2].toUpperCase()}`);

const SHORT: [RegExp, string | ((s: string) => string)][] = [
  [/\bEl(em)?\b\.?$/, "Elementary"],
  // In front of a name, "El" is mostly Spanish: El Campo, El Dorado. New York and Texas also have it further in.
  [/([^\w'])El(?=[ \-/])(?! (Paso|Hajj|Shabazz)\b)/g, "$1Elementary"],
  [/^El (?=#|\d|(Daep|Magnet|Early|Alter)\b)/, "Elementary "],
  [/\bEs\b/, "Elementary School"],
  [/\bH ?s\b(?! Thompson)/i, "High School"], // initials of a name
  [/^Ms(?= School\b)/, "MS"], // Mississippi
  [/\bM ?s\b(?! School\b)/i, "Middle School"],
  [/\b(Ps|Jhs|Is(?=[ /]\d|\/Ps)|Ii|Iii|Iv|Vi|Vii|Viii|Stem|Steam|Kipp|Daep|Jjaep)\b|\/Is\b/g, (s) => s.toUpperCase()],
];

/** The federal file has many names in capitals and short forms. */
export function schoolName(name: string) {
  if (name !== name.toUpperCase()) return name;
  return SHORT.reduce((out, [from, to]) => out.replace(from, to as string), capitals(name));
}
export const cityName = (s: Pick<School, "city" | "state">) => `${s.city === s.city.toUpperCase() ? capitals(s.city) : s.city}, ${s.state}`;

export const day = (iso: string, lang: Lang = "en") =>
  new Date(iso).toLocaleDateString(lang === "es" ? "es-US" : "en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
