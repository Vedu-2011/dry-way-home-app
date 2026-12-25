import { limiter, NEVER_KEEP, visitor } from "@/lib/limit";
import { liveArea, schoolById, SourceError } from "@/lib/sources";
import type { Area } from "@/lib/types";

export const maxDuration = 60;

/** Two people asking for the same school at once share one trip to the map servers. */
const running = new Map<string, Promise<Area | null>>();
/** Maps this server had to go and get. Joining a trip that is already under way is free. */
const trips = limiter(30, 600_000);

const no = (error: string, status: number) => Response.json({ error }, { status, headers: NEVER_KEEP });

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // The host keeps one answer for each web address. Extra words in the address would only make it fetch the map again.
  // Some hosts add the id itself to the address, so that one may stay.
  const words = new URL(req.url).searchParams;
  const extra = words.size > 1 || [...words].some(([key, value]) => value !== id || !["id", "nxtPid"].includes(key));
  if (!/^\d{12}$/.test(id) || extra) return no("not-found", 404);
  let job = running.get(id);
  if (!job) {
    if (!trips.take(visitor(req))) return no("busy", 429);
    job = schoolById(id).then((s) => (s ? liveArea(s) : null));
    running.set(id, job);
    job.finally(() => running.delete(id)).catch(() => {});
  }
  try {
    const area = await job;
    if (!area) return no("not-found", 404);
    return Response.json(area, { headers: { "Cache-Control": "public, s-maxage=604800, max-age=86400" } });
  } catch (e) {
    const source = e instanceof SourceError ? e.source : "unknown";
    console.error(`map failed: ${source}`);
    return no(source, 502);
  }
}
