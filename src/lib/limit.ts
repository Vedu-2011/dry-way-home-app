import { createHash, randomBytes } from "node:crypto";

/**
 * Keeps one visitor from using up the public school, flood and street map servers for everybody.
 * It counts in this server's memory only. The visitor's address is scrambled with a random value that is never
 * written down, and the count is deleted when its time is up. A whole school can share one address, so the limits are roomy.
 */
const SALT = randomBytes(32);
const MOST = 20_000; // visitors remembered at once

/** The host sets this header itself and drops any copy the visitor sends. X-Forwarded-For alone can be made up elsewhere. */
export function visitor(req: Request): string {
  const ip = req.headers.get("x-vercel-forwarded-for")?.split(",")[0].trim().toLowerCase() || "unknown";
  return createHash("sha256").update(SALT).update(network(ip)).digest("base64url");
}
/** One home gets a whole block of long addresses, so the first half of a long one counts as the visitor. */
export function network(ip: string): string {
  if (!ip.includes(":") || ip.includes(".")) return ip.slice(ip.lastIndexOf(":") + 1);
  const [head, tail] = ip.split("::").map((side) => side.split(":").filter(Boolean));
  const full = tail ? [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill("0"), ...tail] : head;
  return full.slice(0, 4).map((part) => part.replace(/^0+(?=.)/, "")).join(":");
}

export function limiter(most: number, ms: number) {
  const seen = new Map<string, { count: number; until: number }>();
  return {
    /** False when this visitor has had enough for now. One go can count for more than one. */
    take(who: string, much = 1): boolean {
      const now = Date.now();
      let mine = seen.get(who);
      if (!mine || mine.until <= now) {
        if (seen.size >= MOST) seen.delete(seen.keys().next().value!);
        const fresh = { count: 0, until: now + ms };
        seen.delete(who);
        seen.set(who, fresh);
        setTimeout(() => seen.get(who) === fresh && seen.delete(who), ms).unref();
        mine = fresh;
      }
      return (mine.count += much) <= most;
    },
    size: () => seen.size,
  };
}

export const NEVER_KEEP = { "Cache-Control": "no-store" };
