import { liveArea, schoolById, SourceError } from "@/lib/sources";
import type { Area } from "@/lib/types";

export const maxDuration = 60;

/** Two people asking for the same school at once share one trip to the map servers. */
const running = new Map<string, Promise<Area | null>>();

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d{12}$/.test(id)) return Response.json({ error: "not-found" }, { status: 404 });
  let job = running.get(id);
  if (!job) {
    job = schoolById(id).then((s) => (s ? liveArea(s) : null));
    running.set(id, job);
    job.finally(() => running.delete(id)).catch(() => {});
  }
  try {
    const area = await job;
    if (!area) return Response.json({ error: "not-found" }, { status: 404 });
    return Response.json(area, { headers: { "Cache-Control": "public, s-maxage=604800, max-age=86400" } });
  } catch (e) {
    console.error(e);
    return Response.json({ error: e instanceof SourceError ? e.source : "unknown" }, { status: 502 });
  }
}
