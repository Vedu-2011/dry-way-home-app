import ready from "../../public/areas/index.json";
import { buildArea, type FemaFeature, type OsmElement } from "./engine/build";
import { projector } from "./engine/geometry";
import { schoolName } from "./format";
import { HALF, type Area, type School } from "./types";

/** Live data for schools that are not prebuilt. Only a school name or id ever goes out, never a start point. */
const AGENT = "dry-way-home/0.1 (student project)";
const NCES = "https://nces.ed.gov/opengis/rest/services/K12_School_Locations/EDGE_GEOCODE_PUBLICSCH_2425/MapServer/0/query";
const FEMA = "https://hazards.fema.gov/arcgis/rest/services/public/NFHL/MapServer/28/query";
const OVERPASS = [
  "https://overpass-api.de/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter", // drops a request now and then, so it gets a second one
];

const BACKUP_AFTER = 6000;

export class SourceError extends Error {
  constructor(
    public source: "schools" | "streets" | "flood",
    detail: string,
  ) {
    super(`${source}: ${detail}`);
  }
}

/** ArcGIS servers drop a request now and then. Try twice more before giving up. */
async function patiently<T>(run: (retry: boolean) => Promise<T>): Promise<T> {
  for (let wait = 500; ; wait *= 3) {
    try {
      return await run(wait > 500);
    } catch (e) {
      if (wait > 1500) throw e;
      await new Promise((done) => setTimeout(done, wait));
    }
  }
}

/** The biggest real answer so far is under 5 MB. One that never ends must not fill the server's memory. */
const MOST_BYTES = 40_000_000;
async function readAll(res: Response): Promise<string> {
  const words = new TextDecoder();
  let [text, bytes] = ["", 0];
  const body = res.body?.getReader();
  for (let part = await body?.read(); part && !part.done; part = await body!.read()) {
    if ((bytes += part.value.length) > MOST_BYTES) {
      body!.cancel().catch(() => {});
      throw new Error("too big");
    }
    text += words.decode(part.value, { stream: true });
  }
  return text + words.decode();
}

async function getJson(source: SourceError["source"], url: string, init: RequestInit & { ms: number }) {
  const { ms, ...rest } = init;
  try {
    const res = await fetch(url, { ...rest, headers: { "User-Agent": AGENT, ...rest.headers }, signal: AbortSignal.timeout(ms) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    // Overpass and ArcGIS both report some errors with a 200, so a body that is not JSON is an error too.
    return JSON.parse(await readAll(res));
  } catch (e) {
    throw new SourceError(source, e instanceof Error ? e.message : "failed");
  }
}

const query = (base: string, params: Record<string, string>) => `${base}?${new URLSearchParams({ f: "json", ...params })}`;

interface NcesRow {
  NCESSCH: string;
  NAME: string;
  STREET: string | null;
  CITY: string;
  STATE: string;
  LAT: number;
  LON: number;
}
const toSchool = (r: NcesRow): School => ({ id: r.NCESSCH, name: r.NAME, street: r.STREET ?? undefined, city: r.CITY, state: r.STATE, lat: r.LAT, lon: r.LON });

/** Many districts file short names: "KOLTER EL", "LAMAR H S". */
const SHORT: Record<string, string[]> = { ELEMENTARY: ["EL", "ELEM", "ES"], MIDDLE: ["MS", "M S"], HIGH: ["HS", "H S"],
  ELEM: ["ELEMENTARY", "EL", "ES"], ES: ["ELEMENTARY", "EL", "ELEM"], MS: ["MIDDLE", "M S"], HS: ["HIGH", "H S"] };

const STATES: Record<string, string> = {
  ALABAMA: "AL", ALASKA: "AK", ARIZONA: "AZ", ARKANSAS: "AR", CALIFORNIA: "CA", COLORADO: "CO", CONNECTICUT: "CT", DELAWARE: "DE", FLORIDA: "FL",
  GEORGIA: "GA", HAWAII: "HI", IDAHO: "ID", ILLINOIS: "IL", INDIANA: "IN", IOWA: "IA", KANSAS: "KS", KENTUCKY: "KY", LOUISIANA: "LA", MAINE: "ME",
  MARYLAND: "MD", MASSACHUSETTS: "MA", MICHIGAN: "MI", MINNESOTA: "MN", MISSISSIPPI: "MS", MISSOURI: "MO", MONTANA: "MT", NEBRASKA: "NE", NEVADA: "NV",
  "NEW HAMPSHIRE": "NH", "NEW JERSEY": "NJ", "NEW MEXICO": "NM", "NEW YORK": "NY", "NORTH CAROLINA": "NC", "NORTH DAKOTA": "ND", OHIO: "OH",
  OKLAHOMA: "OK", OREGON: "OR", PENNSYLVANIA: "PA", "RHODE ISLAND": "RI", "SOUTH CAROLINA": "SC", "SOUTH DAKOTA": "SD", TENNESSEE: "TN", TEXAS: "TX",
  UTAH: "UT", VERMONT: "VT", VIRGINIA: "VA", WASHINGTON: "WA", "WEST VIRGINIA": "WV", WISCONSIN: "WI", WYOMING: "WY",
};
const CODES = new Set([...Object.values(STATES), "DC"]);
/** "Lincoln Portland Oregon" -> "Lincoln Portland OR". Only at the end, because "Washington Elementary" is a school. */
function shortState(words: string[]): string[] {
  for (const n of [2, 1]) {
    const code = words.length > n ? STATES[words.slice(-n).join(" ")] : undefined;
    // "George Washington" is far more often a school than a state, so Washington needs a school and a city in front.
    if (code && !(code === "WA" && words.length < 3)) return [...words.slice(0, -n), code];
  }
  return words;
}

/** Capital words of letters, digits and a few marks. "H.S." and "H S" become "HS", and a dot at the end of a word goes. */
const typedWords = (q: string) =>
  q.replace(/[‘’]/g, "'").toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Z0-9'. -]/g, " ")
    .replace(/(?<![A-Z0-9'.])([HME])[. ]+S(?![A-Z0-9'])\.?/g, "$1S").split(/\s+/).map((w) => w.replace(/\.+$/, "")).filter(Boolean);
/** Null when there is too little to search for. */
function searchWords(q: string): string[] | null {
  let words = shortState(typedWords(q)).slice(0, 7);
  if (words.length > 1) words = words.filter((w) => w !== "SCHOOL");
  if (words.join("").replace(/[^A-Z0-9]/g, "").length < 3) return null;
  return words;
}
/** Each word must appear in the name, the city or as the state. */
export function schoolWhere(q: string): string | null {
  return searchWords(q)?.map(clause).join(" AND ") ?? null;
}
function clause(w: string): string {
  const v = w.replace(/'/g, "''");
  const parts = [`UPPER(NAME) LIKE '%${v}%'`, `UPPER(CITY) LIKE '${v}%'`, `UPPER(CITY) LIKE '% ${v}%'`];
  if (/^[A-Z]{2}$/.test(w)) parts.push(`STATE = '${v}'`);
  for (const short of SHORT[w] ?? []) parts.push(`UPPER(NAME) LIKE '% ${short}'`, `UPPER(NAME) LIKE '% ${short} %'`);
  return `(${parts.join(" OR ")})`;
}

/** One letter wrong, missing, extra, or two swapped. */
export function oneSlip(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const rest = (x: string, y: string) => a.slice(i + x.length) === b.slice(i + y.length);
  if (a.length !== b.length) return a.length > b.length ? rest("-", "") : rest("", "-");
  return rest("-", "-") || (a[i] === b[i + 1] && a[i + 1] === b[i] && rest("--", "--"));
}
/** Long words that could hold a typo. Very common ones are left alone. */
const PLAIN = new Set(["ELEMENTARY", "MIDDLE", "SCHOOL", "ACADEMY"]);
const maybeWrong = (w: string) => /^[A-Z]{5,20}$/.test(w) && !PLAIN.has(w);
/**
 * Like schoolWhere, but one word may have a slip in it: one search for each word it could be.
 * A slip leaves the first or the second half of a word as it was, unless the two letters in the middle are swapped.
 * That keeps the search short, because the federal server takes ten seconds over a pattern for every letter.
 */
export function closeWhere(words: string[]): string[] {
  return words.flatMap((w, i) => {
    if (!maybeWrong(w)) return [];
    const half = Math.ceil(w.length / 2);
    const [head, tail] = [w.slice(0, half), w.slice(half)];
    const swapped = `${head.slice(0, -1)}__${tail.slice(1)}`;
    const near = [`UPPER(NAME) LIKE '${head}%'`, `UPPER(NAME) LIKE '% ${head}%'`, `UPPER(NAME) LIKE '%${tail}%'`, `UPPER(NAME) LIKE '%${swapped}%'`,
      `UPPER(CITY) LIKE '${head}%'`, `UPPER(CITY) LIKE '%${tail}'`, `UPPER(CITY) LIKE '${swapped}%'`];
    return [[...words.filter((_, j) => j !== i).map(clause), `(${near.join(" OR ")})`].join(" AND ")];
  }).slice(0, 3);
}

async function schools(where: string, count: string, ms = 9000): Promise<School[]> {
  const data = await getJson("schools", query(NCES, {
    outFields: "NCESSCH,NAME,STREET,CITY,STATE,LAT,LON", returnGeometry: "false", orderByFields: "NAME", resultRecordCount: count,
  }), { ms, method: "POST", body: new URLSearchParams({ where }) }); // a search for typos is too long for an address
  if (!Array.isArray(data.features)) throw new SourceError("schools", data.error?.message ?? "no list came back");
  return data.features.map((f: { attributes: NcesRow }) => toSchool(f.attributes));
}
/**
 * The federal list files some schools under a town their families never say, so "Kolter Elementary, Houston" is in Bellaire.
 * When every word together finds nothing, it looks for names one letter away and says `close`.
 * Then the last words are dropped one at a time, and `loose` says so.
 * `more` is asked before each extra look at the list, and can say that this visitor has had enough of them.
 */
export async function searchSchools(q: string, more: (looks: number) => boolean = () => true): Promise<{ schools: School[]; loose: boolean; close?: boolean; partial?: boolean }> {
  const all = shortState(typedWords(q));
  const state = all.length > 1 && CODES.has(all.at(-1)!) ? all.at(-1)! : null;
  const words = (state ? all.slice(0, -1) : all).slice(0, 7);
  const until = Date.now() + 13_000;
  let partial = false; // a later look failed, so tomorrow's answer could be better
  for (let n = words.length; n > 0 && words.length - n < 4; n--) {
    const some = words.slice(0, n).join(" ");
    // A stub like "St" would match half the country.
    if (n < words.length && some.replace(/[^A-Z0-9]/g, "").length < 4) break;
    const where = schoolWhere(some);
    if (!where) break;
    if (n < words.length && !more(1)) return { schools: [], loose: false, partial: true };
    // A state the family typed always counts, however many other words are dropped.
    let found: School[];
    try {
      found = await schools(state ? `${where} AND STATE = '${state}'` : where, "12", Math.max(500, Math.min(9000, until - Date.now())));
    } catch (e) {
      // The full search already answered "none", so a slow extra look must not turn that into "the list is down".
      if (n < words.length) return { schools: [], loose: false, partial: true };
      throw e;
    }
    if (found.length) return { schools: found, loose: n < words.length, ...(partial && { partial }) };
    if (n === words.length) {
      const near = await closeSchools(searchWords(some) ?? [], state, until, more);
      partial = near.partial;
      if (near.schools.length) return { schools: near.schools, loose: false, close: true, ...(partial && { partial }) };
    }
  }
  return { schools: [], loose: false, ...(partial && { partial }) };
}
/** Time kept back for the search with fewer words, which comes after the look for typos. */
const KEPT = 4500;
/** This look is extra, so when it fails or is slow the plain search goes on without it, and `partial` says so. */
async function closeSchools(words: string[], state: string | null, until: number, more: (looks: number) => boolean): Promise<{ schools: School[]; partial: boolean }> {
  const wheres = closeWhere(words);
  const ms = Math.min(5000, until - Date.now() - KEPT);
  if (!wheres.length || ms < 500 || !more(wheres.length)) return { schools: [], partial: !!wheres.length };
  let partial = false;
  const lists = await Promise.all(wheres.map((where) => schools(state ? `${where} AND STATE = '${state}'` : where, "2000", ms).catch(() => ((partial = true), []))));
  const list = [...new Map(lists.flat().map((s) => [s.id, s])).values()];
  const typed = words.filter(maybeWrong);
  // Half a word matches many names, so each result is checked here.
  const hits = list.filter((s) => {
    const has = `${s.name} ${s.city}`.toUpperCase().split(/[^A-Z0-9']+/);
    return typed.every((t) => has.some((w) => w.includes(t) || oneSlip(t, w)));
  });
  return { schools: hits.slice(0, 12), partial };
}
/** No dots or apostrophes, and single letters joined: "A. D. O'FALLON" is "AD OFALLON". */
const bare = (text: string) => text.replace(/'/g, "").replace(/\./g, " ").replace(/\s+/g, " ").trim().replace(/\b([A-Z]) (?=[A-Z]\b)/g, "$1");
/** Schools whose maps ship with the site. They open even when every other server is down. `matched` is false when none fit the search. */
export function readySchools(q: string): { schools: School[]; matched: boolean } {
  const words = bare((searchWords(q) ?? []).join(" ")).split(" ").filter(Boolean);
  const state = words.length > 1 && CODES.has(words.at(-1)!) ? words.at(-1)! : null;
  const fits = (s: School, w: string, i: number) => {
    // A state at the end is that state or no match. "MS" may also be a middle school.
    if (state && i === words.length - 1 && w !== "MS") return s.state === w;
    // Both the name on file and the name on the page count: "ALCOTT EL" is shown as "Alcott Elementary".
    const text = ` ${bare(`${s.name} ${schoolName(s.name)} ${s.city} ${s.state}`.toUpperCase())} `;
    return text.includes(w.length < 3 ? ` ${w}` : w) || (SHORT[w] ?? []).some((short) => text.includes(` ${short} `));
  };
  const all = ready as School[];
  const hits = all.filter((s) => words.every((w, i) => fits(s, w, i)));
  if (hits.length) return { schools: hits, matched: true };
  const score = (s: School) => words.filter((w, i) => !PLAIN.has(w) && fits(s, w, i)).length;
  return { schools: [...all].sort((a, b) => score(b) - score(a)).slice(0, 5), matched: false };
}
/** Every school the federal list puts in one city. Only the scripts ask for this. */
export const citySchools = (city: string, state: string) => schools(`UPPER(CITY) = '${city.toUpperCase()}' AND STATE = '${state}'`, "200");
export async function schoolById(id: string): Promise<School | null> {
  if (!/^\d{12}$/.test(id)) return null;
  const [found] = await schools(`NCESSCH = '${id}'`, "1");
  if (!found) return null;
  if (found.id !== id || !Number.isFinite(found.lat) || !Number.isFinite(found.lon)) throw new SourceError("schools", "not the school asked for");
  return found;
}

function box(school: School, half: number) {
  const { toLatLon } = projector(school.lat, school.lon);
  const sw = toLatLon([-half, -half]);
  const ne = toLatLon([half, half]);
  return { s: sw.lat, w: sw.lon, n: ne.lat, e: ne.lon };
}

export async function fetchStreets(school: School): Promise<{ elements: OsmElement[]; date: string | null }> {
  const { s, w, n, e } = box(school, HALF);
  const bb = [s, w, n, e].map((v) => v.toFixed(6)).join(",");
  const ql = `[out:json][timeout:25][bbox:${bb}];
way[highway][highway!~"^(proposed|construction|raceway)$"][service!~"^(driveway|parking_aisle|drive-through)$"]->.w;
.w out geom qt;
(node(w.w)[ford];node(w.w)[barrier][~"^(access|foot|locked)$"~"."];);
out qt;
(way[railway~"^(rail|light_rail|subway)$"];way[waterway~"^(river|stream|canal)$"];way[natural=water];);
out geom qt;
(nwr[amenity~"^(library|community_centre|fire_station|place_of_worship|school|townhall)$"][name];nwr[leisure=park][name];);
out geom qt;`;
  const ask = async (url: string) => {
    const data = await getJson("streets", url, { method: "POST", body: new URLSearchParams({ data: ql }), ms: 24000 });
    if (data.remark && /error|timed out/i.test(data.remark)) throw new SourceError("streets", data.remark);
    if (!Array.isArray(data.elements) || !data.elements.length) throw new SourceError("streets", "nothing came back");
    return { elements: data.elements as OsmElement[], date: (data.osm3s?.timestamp_osm_base as string) ?? null };
  };
  return firstToAnswer(OVERPASS.map((url) => () => ask(url)), BACKUP_AFTER);
}

/** Ask one server. Ask the next one only when the last one asked fails or takes longer than `patience`. The first good answer wins. */
export function firstToAnswer<T>(asks: (() => Promise<T>)[], patience: number): Promise<T> {
  return new Promise((resolve, reject) => {
    let next = 0;
    let open = 0;
    let settled = false;
    let firstError: unknown;
    const go = () => {
      if (settled || next >= asks.length) return;
      const mine = ++next;
      open++;
      const timer = setTimeout(() => mine === next && go(), patience);
      asks[mine - 1]().then(
        (value) => {
          clearTimeout(timer);
          settled = true;
          resolve(value);
        },
        (error) => {
          clearTimeout(timer);
          firstError ??= error;
          open--;
          if (mine === next) go();
          if (!open && next >= asks.length) reject(firstError);
        },
      );
    };
    go();
  });
}

const MOST_PAGES = 20;
export async function fetchFlood(school: School): Promise<FemaFeature[]> {
  const { s, w, n, e } = box(school, HALF + 80);
  const out: FemaFeature[] = [];
  for (let offset = 0, pages = 0; ; offset = out.length) {
    // A list that never ends is an error. Cutting it short could hide a flood zone.
    if (++pages > MOST_PAGES) throw new SourceError("flood", "too many pages");
    const data = await patiently(async (retry) => {
      // Some coasts have shapes too heavy for FEMA's server to send whole. A second try allows edges to move by about a meter.
      const page = await getJson("flood", query(FEMA, {
        where: "1=1", geometry: [w, s, e, n].join(","), geometryType: "esriGeometryEnvelope", inSR: "4326", outSR: "4326",
        spatialRel: "esriSpatialRelIntersects", outFields: "FLD_ZONE,SFHA_TF", returnGeometry: "true", geometryPrecision: "6",
        orderByFields: "OBJECTID", resultOffset: String(offset), ...(retry && { maxAllowableOffset: "0.00001" }),
      }), { ms: retry ? 14000 : 8000 });
      // An error must never look like "no flood zones here".
      if (!Array.isArray(page.features)) throw new SourceError("flood", page.error?.message ?? "no shapes came back");
      return page;
    });
    out.push(...data.features);
    if (!data.exceededTransferLimit || !data.features.length) return out;
  }
}

export async function liveArea(school: School): Promise<Area> {
  const [streets, fema] = await Promise.all([fetchStreets(school), fetchFlood(school)]);
  return buildArea({ school, osm: streets.elements, fema, osmDate: streets.date, builtAt: new Date().toISOString() });
}
