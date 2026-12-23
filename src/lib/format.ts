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

const SHORT: [RegExp, string][] = [[/\bEl(em)?\b\.?$/, "Elementary"], [/\bEl\b(?= )/, "Elementary"], [/\bH ?s\b/i, "High School"], [/\bM ?s\b/i, "Middle School"]];

/** The federal file has many names in capitals and short forms. */
export function schoolName(name: string) {
  if (name !== name.toUpperCase()) return name;
  let out = name.toLowerCase().replace(/(^|[\s\-/(.&])([a-z])/g, (_, a, b) => a + b.toUpperCase());
  for (const [from, to] of SHORT) out = out.replace(from, to);
  return out;
}
export const cityName = (s: Pick<School, "city" | "state">) =>
  `${s.city === s.city.toUpperCase() ? s.city.toLowerCase().replace(/(^|[\s\-'])([a-z])/g, (_, a, b) => a + b.toUpperCase()) : s.city}, ${s.state}`;

export const day = (iso: string, lang: Lang = "en") =>
  new Date(iso).toLocaleDateString(lang === "es" ? "es-US" : "en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
