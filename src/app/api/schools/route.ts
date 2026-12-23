import { readySchools, schoolWhere, searchSchools } from "@/lib/sources";

export const maxDuration = 15;

export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").slice(0, 80);
  if (!schoolWhere(q)) return Response.json({ schools: [] });
  try {
    const { partial, ...found } = await searchSchools(q);
    // An answer with a failed look in it is not kept, so the next family gets a full one.
    // No match and a failed look means "I couldn't finish", not "there is no such school".
    return Response.json({ ...found, ...(partial && !found.schools.length && { unfinished: true }) }, { headers: { "Cache-Control": partial ? "no-store" : "public, s-maxage=86400, max-age=3600" } });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "schools", ...readySchools(q) }, { status: 502 });
  }
}
