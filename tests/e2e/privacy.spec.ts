import { expect, test, type Page } from "@playwright/test";
import { COPY } from "../../src/lib/copy";

const SAMPLE = "080249000128";
const PAGES = ["/", "/city", "/method", "/privacy", `/school/${SAMPLE}`, `/plan/${SAMPLE}`, `/letter/${SAMPLE}`, "/school/nope", "/no-such-page"];

for (const path of PAGES)
  test(`${path} links to the privacy page and its console is quiet`, async ({ page }) => {
    const said: string[] = [];
    page.on("console", (m) => ["error", "warning"].includes(m.type()) && said.push(m.text()));
    page.on("pageerror", (e) => said.push(String(e)));
    await page.goto(path);
    await expect(page.locator("h1").first()).toBeVisible();
    const link = page.locator("footer").getByRole("link", { name: COPY.en.privacyLink, exact: true });
    await expect(link).toHaveCount(1);
    await link.click();
    await expect(page).toHaveURL(/\/privacy$/);
    await expect(page.locator("h1")).toHaveText(/^What stays on your device/);
    // A page that isn't there answers 404, and the browser always notes that.
    expect(said.filter((s) => path !== "/no-such-page" || !s.includes("404"))).toEqual([]);
  });

test("the privacy page is in both languages and says who to ask", async ({ page }) => {
  await page.goto("/privacy");
  for (const lang of ["en", "es"]) {
    if (lang === "es") await page.getByRole("button", { name: "Español" }).click();
    await expect(page.locator("main")).toContainText(lang === "en" ? "Last updated" : "Última actualización");
    await expect(page.locator('main a[href="https://github.com/Vedu-2011/dry-way-home-app/issues"]')).toBeVisible();
    for (const name of ["Vercel", "National Center for Education Statistics", "FEMA", "overpass-api.de", "overpass.private.coffee", "maps.mail.ru"]) await expect(page.locator("main")).toContainText(name);
  }
});

const kept = (page: Page) => page.evaluate(async () => ({
  storage: Object.keys(localStorage).sort(),
  session: sessionStorage.length,
  cookie: document.cookie,
  pages: (await (await caches.open("dwh-saved")).keys()).map((r) => new URL(r.url).pathname).filter((p) => !p.startsWith("/_next/static/")).sort(),
}));
test("what the privacy page says is kept and erased is what is kept and erased", async ({ page, context }) => {
  await page.goto(`/plan/${SAMPLE}`);
  await page.getByLabel("Name 1").fill("Grandma");
  await expect(page.getByText(COPY.en.offlineReady)).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Español" }).click();
  const all = await kept(page);
  expect(all).toEqual({ storage: ["dwh:lang", "dwh:last", `dwh:plan:${SAMPLE}`], session: 0, cookie: "", pages: ["/", `/areas/${SAMPLE}.json`, `/letter/${SAMPLE}`, `/plan/${SAMPLE}`, `/school/${SAMPLE}`] });
  expect(await context.cookies()).toEqual([]);
  await page.getByRole("button", { name: COPY.es.forget }).click();
  await expect.poll(async () => { const { storage, pages } = await kept(page); return { storage, pages }; }).toEqual({ storage: ["dwh:lang"], pages: ["/"] });
});

test("the privacy page names every part of a plan, and nothing a plan doesn't have", async ({ page }) => {
  // A new part of a plan has no words here, so this test fails until the page says it too.
  const words: Record<string, [string, string]> = {
    start: ["the start", "el punto de partida"],
    meet: ["the meeting places", "los puntos de encuentro"],
    second: ["the meeting places", "los puntos de encuentro"],
    pickup: ["who picks up your child", "quién recoge a su hijo o hija"],
    contacts: ["the names and phone numbers", "los nombres y teléfonos"],
    office: ["and the school office’s number", "y el teléfono de la oficina de la escuela"],
  };
  await page.goto(`/plan/${SAMPLE}`);
  await page.getByLabel("Name 1").fill("Grandma");
  const parts = await page.evaluate((key) => Object.keys(JSON.parse(localStorage.getItem(key)!)), `dwh:plan:${SAMPLE}`);
  expect(parts.sort()).toEqual(Object.keys(words).sort());
  await page.goto("/privacy");
  for (const [i, start] of [[0, "For each plan: "], [1, "De cada plan: "]] as const) {
    if (i) await page.getByRole("button", { name: "Español" }).click();
    const list = [...new Set(Object.values(words).map((w) => w[i]))].join(", ");
    await expect(page.locator("main")).toContainText(`${start}${list}. `);
    await expect(page.locator("main li").filter({ hasText: /note|nota/i })).toHaveCount(0);
  }
});

test("an address that is not a school number is never asked for", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (r) => /\/(api|areas|houses)\//.test(r.url()) && asked.push(r.url()));
  await page.goto("/school/..%2Fapi%2Fschools%3Fq%3Dabc%23");
  await expect(page.getByRole("alert").filter({ hasText: COPY.en.areaError["not-found"] })).toBeVisible();
  expect(asked).toEqual([]);
});

test("too many requests: the page says so in plain words, and ready-made schools still open", async ({ page }) => {
  await page.route("**/api/area/*", (r) => r.fulfill({ status: 429, json: { error: "busy" } }));
  await page.route("**/api/schools?*", (r) => r.fulfill({ status: 429, json: { error: "busy", matched: true, schools: [{ id: SAMPLE, name: "CREEKSIDE", city: "BOULDER", state: "CO", lat: 40, lon: -105 }] } }));
  await page.goto("/school/010000500870");
  await expect(page.getByRole("alert").filter({ hasText: COPY.en.areaError.busy })).toBeVisible();
  await page.getByRole("searchbox").fill("Creekside");
  await expect(page.getByText(COPY.en.searchBusy)).toBeVisible();
  await expect(page.locator(`a[href="/school/${SAMPLE}"]`)).toBeVisible();
  await page.getByRole("button", { name: "Español" }).click();
  await expect(page.getByText(COPY.es.areaError.busy)).toBeVisible();
});

test("erasing in one tab also stops a save that is still running in another", async ({ page, context }) => {
  // The first tab's save waits for one page until the other tab has erased the plan.
  let letItGo = () => {};
  const erased = new Promise<void>((done) => (letItGo = done));
  await page.route(`**/letter/${SAMPLE}`, async (r) => (await erased, r.continue()));
  await page.goto(`/plan/${SAMPLE}`);
  await page.getByLabel("Name 1").fill("Grandma");
  const tab = await context.newPage();
  await tab.goto(`/plan/${SAMPLE}`);
  await tab.getByRole("button", { name: COPY.en.forget }).click();
  await expect(page.getByLabel("Name 1")).toHaveValue("");
  letItGo();
  await page.waitForTimeout(2000);
  const { storage, pages } = await kept(tab);
  expect({ storage: storage.filter((k) => k.startsWith("dwh:plan")), pages: pages.filter((p) => p !== "/") }).toEqual({ storage: [], pages: [] });
  for (const one of [page, tab]) await expect(one.getByTestId("offline")).toBeEmpty();
});

test("a school nobody opened is not named to the server", async ({ page }) => {
  await page.goto(`/plan/${SAMPLE}`);
  await expect(page.getByText(COPY.en.offlineReady)).toBeVisible({ timeout: 20_000 }); // it asks for its own pages until then
  const asked: string[] = [];
  page.on("request", (r) => /\/(plan|school|letter)\//.test(r.url()) && asked.push(r.url()));
  await page.goto("/privacy");
  await expect(page.getByRole("link", { name: COPY.en.myPlan })).toBeVisible();
  await page.route("**/api/schools?*", (r) => r.fulfill({ json: { schools: [{ id: "010000500870", name: "SOMEWHERE", city: "X", state: "AL", lat: 34, lon: -86 }], loose: false } }));
  await page.goto("/no-such-page");
  await page.getByRole("searchbox").fill("Somewhere");
  await expect(page.locator('a[href="/school/010000500870"]')).toBeVisible();
  await page.waitForTimeout(800);
  expect(asked).toEqual([]);
});
