// Opens a saved family plan with no internet. This file only reads the saved copies; src/lib/offline.ts makes them.
// Nothing is saved for people who only look around, and nothing here is ever sent anywhere.
const SLOW = 4000;
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  if (url.pathname.startsWith("/_next/static/")) e.respondWith(kept(url).then((had) => had ?? fetch(e.request)));
  else if (e.request.mode === "navigate" || url.pathname.startsWith("/areas/")) e.respondWith(fresh(e.request, url));
});

const kept = (url) => caches.match(url.origin + url.pathname, { ignoreVary: true });

// The live page wins. The saved copy steps in when there is no internet, or when it is too slow to wait for.
async function fresh(request, url) {
  const had = await kept(url);
  const live = fetch(request);
  if (had) {
    live.catch(() => {});
    const slow = new Promise((done) => setTimeout(done, SLOW, had));
    return Promise.race([live.then((r) => (r.status >= 500 ? had : r), () => had), slow]);
  }
  try {
    return await live;
  } catch (error) {
    const home = request.mode === "navigate" && url.pathname !== "/" && (await caches.match(url.origin + "/", { ignoreVary: true }));
    if (home) return Response.redirect("/?offline=1", 302);
    throw error;
  }
}
