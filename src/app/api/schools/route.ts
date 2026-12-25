import { limiter, NEVER_KEEP, visitor } from "@/lib/limit";
import { readySchools, schoolWhere, searchSchools } from "@/lib/sources";

export const maxDuration = 15;

const searches = limiter(120, 60_000);
/** When a search finds nothing, it looks a few more times: for typos, and with fewer words. Those looks have a count of their own. */
const looks = limiter(120, 60_000);

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  // The host keeps one answer for each web address. Extra words in the address would only make it ask again.
  if (params.size > 1 || (params.size && !params.has("q"))) return Response.json({ error: "unknown" }, { status: 400, headers: NEVER_KEEP });
  const q = (params.get("q") ?? "").slice(0, 80);
  if (!schoolWhere(q)) return Response.json({ schools: [] });
  const who = visitor(req);
  if (!searches.take(who)) return Response.json({ error: "busy", ...readySchools(q) }, { status: 429, headers: { ...NEVER_KEEP, "Retry-After": "60" } });
  try {
    const { partial, ...found } = await searchSchools(q, (n) => looks.take(who, n));
    // An answer with a failed look in it is not kept, so the next family gets a full one.
    // No match and a failed look means "I couldn't finish", not "there is no such school".
    return Response.json({ ...found, ...(partial && !found.schools.length && { unfinished: true }) }, { headers: { "Cache-Control": partial ? "no-store" : "public, s-maxage=86400, max-age=3600" } });
  } catch {
    // Never the search itself or the other server's words: a log is no place for what somebody typed.
    console.error("search failed: schools");
    return Response.json({ error: "schools", ...readySchools(q) }, { status: 502, headers: NEVER_KEEP });
  }
}
