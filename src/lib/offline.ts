import type { Area } from "./types";

const CACHE = "dwh-saved";
const pages = (id: string) => [`/plan/${id}`, `/school/${id}`, `/letter/${id}`];
const files = (text: string) => text.match(/\/_next\/static\/[^"'\\)\s?]+/g) ?? [];
const fonts = (css: string, at: string) => [...css.matchAll(/url\(["']?([^"')]+\.woff2)/g)].map((m) => new URL(m[1], new URL(at, location.origin)).pathname);

/** Goes up when a plan is erased, so a save that is still running stops instead of putting it back. */
const erased = new Map<string, number>();
const running = new Map<string, Promise<boolean>>();
/** Tells this site's other tabs in the same browser, because one of them may be saving the same plan. */
const tabs = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("dwh-erased");
const watchers = new Set<(id: string) => void>();
if (tabs) tabs.onmessage = (e: MessageEvent<string>) => {
  watchers.forEach((fn) => fn(e.data));
  void forgetHere(e.data);
};
/** Runs `fn` when another tab erases a plan. */
export function onErased(fn: (id: string) => void) {
  watchers.add(fn);
  return () => void watchers.delete(fn);
}

/** Save everything the plan needs to open with no internet. True only when all of it is on the device. */
export function keepOffline(area: Area): Promise<boolean> {
  const save = keepAll(area);
  running.set(area.school.id, save);
  return save;
}
async function keepAll(area: Area): Promise<boolean> {
  const { id } = area.school;
  const turn = erased.get(id);
  const stop = () => {
    if (erased.get(id) !== turn) throw new Error("erased");
  };
  if (!("caches" in window) || !("serviceWorker" in navigator)) return false;
  try {
    await navigator.serviceWorker.register("/sw.js");
    const get = async (url: string) => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(url);
      return res;
    };
    const html = await Promise.all(["/", ...pages(id)].map(async (url) => ({ url, res: await get(url) })));
    // The pages name their scripts and styles, and the styles name the fonts.
    const named = new Set<string>();
    for (const { res } of html) files(await res.clone().text()).forEach((f) => named.add(f));
    for (const e of performance.getEntriesByType("resource")) files(new URL(e.name).pathname).forEach((f) => named.add(f));
    const cache = await caches.open(CACHE);
    const keepFiles = (urls: string[]) =>
      Promise.all(
        urls.map(async (url) => {
          let had = await cache.match(url);
          if (!had) {
            had = await get(url);
            await cache.put(url, had.clone());
          }
          return url.endsWith(".css") ? fonts(await had.text(), url) : [];
        }),
      );
    await keepFiles((await keepFiles([...named])).flat());
    // Pages go in last, so a saved page never points at a file that isn't saved.
    stop();
    await cache.put(`/areas/${id}.json`, new Response(JSON.stringify(area), { headers: { "Content-Type": "application/json" } }));
    for (const { url, res } of html) {
      stop();
      await cache.put(url, res);
    }
    stop();
    // Asks the browser not to clear the files by itself. Firefox can leave this unanswered, and they are saved either way.
    navigator.storage?.persist?.().catch(() => false);
    return true;
  } catch {
    return false;
  }
}

export function forgetOffline(id: string) {
  tabs?.postMessage(id);
  return forgetHere(id);
}
async function forgetHere(id: string) {
  erased.set(id, (erased.get(id) ?? 0) + 1);
  if (!("caches" in window)) return;
  const cache = await caches.open(CACHE).catch(() => null);
  const clear = () => Promise.all([...pages(id), `/areas/${id}.json`].map((url) => cache?.delete(url)));
  await clear();
  // A save that was already writing may have landed one page after the first pass.
  await running.get(id);
  await clear();
}
