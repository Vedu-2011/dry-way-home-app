import { buildArea, type FemaFeature, type OsmElement } from "./engine/build";
import { projector } from "./engine/geometry";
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

async function getJson(source: SourceError["source"], url: string, init: RequestInit & { ms: number }) {
  const { ms, ...rest } = init;
  try {
    const res = await fetch(url, { ...rest, headers: { "User-Agent": AGENT, ...rest.headers }, signal: AbortSignal.timeout(ms) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    // Overpass and ArcGIS both report some errors with a 200, so a body that is not JSON is an error too.
    return JSON.parse(await res.text());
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
const SHORT: Record<string, string[]> = { ELEMENTARY: ["EL", "ELEM", "ES"], MIDDLE: ["MS", "M S"], HIGH: ["HS", "H S"] };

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

/** Each word must appear in the name, city, street or as the state. Letters, digits and a few marks only. */
export function schoolWhere(q: string): string | null {
  let words = q.toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Z0-9'. -]/g, " ").split(/\s+/).filter(Boolean);
  words = shortState(words).slice(0, 7);
  if (words.length > 1) words = words.filter((w) => w !== "SCHOOL");
  if (words.join("").replace(/[^A-Z0-9]/g, "").length < 3) return null;
  return words
    .map((w) => {
      const v = w.replace(/'/g, "''");
      const parts = [`UPPER(NAME) LIKE '%${v}%'`, `UPPER(CITY) LIKE '${v}%'`, `UPPER(CITY) LIKE '% ${v}%'`];
      if (/^[A-Z]{2}$/.test(w)) parts.push(`STATE = '${v}'`);
      for (const short of SHORT[w] ?? []) parts.push(`UPPER(NAME) LIKE '% ${short}'`, `UPPER(NAME) LIKE '% ${short} %'`);
      return `(${parts.join(" OR ")})`;
    })
    .join(" AND ");
}

async function schools(where: string, count: string, ms = 9000): Promise<School[]> {
  const data = await getJson("schools", query(NCES, {
    where, outFields: "NCESSCH,NAME,STREET,CITY,STATE,LAT,LON", returnGeometry: "false", orderByFields: "NAME", resultRecordCount: count,
  }), { ms });
  if (!Array.isArray(data.features)) throw new SourceError("schools", data.error?.message ?? "no list came back");
  return data.features.map((f: { attributes: NcesRow }) => toSchool(f.attributes));
}
/**
 * The federal list files some schools under a town their families never say, so "Kolter Elementary, Houston" is in Bellaire.
 * When every word together finds nothing, the last words are dropped one at a time, and `loose` says so.
 */
export async function searchSchools(q: string): Promise<{ schools: School[]; loose: boolean }> {
  const all = shortState(q.toUpperCase().split(/[\s,]+/).filter(Boolean));
  const state = all.length > 1 && CODES.has(all.at(-1)!) ? all.at(-1)! : null;
  const words = state ? all.slice(0, -1) : all;
  const until = Date.now() + 13_000;
  for (let n = words.length; n > 0 && words.length - n < 4; n--) {
    const some = words.slice(0, n).join(" ");
    // A stub like "St" would match half the country.
    if (n < words.length && some.replace(/[^A-Z0-9]/g, "").length < 4) break;
    const where = schoolWhere(some);
    if (!where) break;
    // A state the family typed always counts, however many other words are dropped.
    const found = await schools(state ? `${where} AND STATE = '${state}'` : where, "12", Math.max(500, Math.min(9000, until - Date.now())));
    if (found.length) return { schools: found, loose: n < words.length };
  }
  return { schools: [], loose: false };
}
export const schoolById = async (id: string): Promise<School | null> => (/^\d{12}$/.test(id) ? ((await schools(`NCESSCH = '${id}'`, "1"))[0] ?? null) : null);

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

export async function fetchFlood(school: School): Promise<FemaFeature[]> {
  const { s, w, n, e } = box(school, HALF + 80);
  const out: FemaFeature[] = [];
  for (let offset = 0; ; offset = out.length) {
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
