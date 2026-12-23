import { readySchools, schoolWhere, searchSchools } from "@/lib/sources";

export const maxDuration = 15;

export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").slice(0, 80);
  if (!schoolWhere(q)) return Response.json({ schools: [] });
  try {
    return Response.json(await searchSchools(q), { headers: { "Cache-Control": "public, s-maxage=86400, max-age=3600" } });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "schools", schools: readySchools(q) }, { status: 502 });
  }
}
