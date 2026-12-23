import type { Area } from "./types";

const CACHE = "dwh-saved";
const pages = (id: string) => [`/plan/${id}`, `/school/${id}`, `/letter/${id}`];
const files = (text: string) => text.match(/\/_next\/static\/[^"'\\)\s?]+/g) ?? [];

/** Save everything the plan needs to open with no internet. True only when all of it is on the device. */
export async function keepOffline(area: Area): Promise<boolean> {
  if (!("caches" in window) || !("serviceWorker" in navigator)) return false;
  try {
    await navigator.serviceWorker.register("/sw.js");
    const get = async (url: string) => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(url);
      return res;
    };
    const html = await Promise.all(["/", ...pages(area.school.id)].map(async (url) => ({ url, res: await get(url) })));
    // The pages name their scripts and styles, and the styles name the fonts.
    const named = new Set<string>();
    for (const { res } of html) files(await res.clone().text()).forEach((f) => named.add(f));
    for (const e of performance.getEntriesByType("resource")) files(new URL(e.name).pathname).forEach((f) => named.add(f));
    const cache = await caches.open(CACHE);
    await Promise.all(
      [...named].map(async (url) => {
        if (!(await cache.match(url))) await cache.put(url, await get(url));
      }),
    );
    // Pages go in last, so a saved page never points at a file that isn't saved.
    await cache.put(`/areas/${area.school.id}.json`, new Response(JSON.stringify(area), { headers: { "Content-Type": "application/json" } }));
    for (const { url, res } of html) await cache.put(url, res);
    await navigator.storage?.persist?.().catch(() => false);
    return true;
  } catch {
    return false;
  }
}

export async function forgetOffline(id: string) {
  if (!("caches" in window)) return;
  const cache = await caches.open(CACHE).catch(() => null);
  await Promise.all([...pages(id), `/areas/${id}.json`].map((url) => cache?.delete(url)));
}
