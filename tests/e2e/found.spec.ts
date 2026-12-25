import { existsSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/* What a search engine reads: one web address, a title, a description and a sharing card on every page, robots.txt, the sitemap, and links that work. */
const SITE = "https://dry-way-home.vercel.app";
const SAMPLE = "080249000128";
const FIXED = ["/", "/city", "/method", "/privacy"];
const PAGES = [...FIXED, `/school/${SAMPLE}`, `/plan/${SAMPLE}`, `/letter/${SAMPLE}`];
const GONE = ["/school/nope", "/plan/0802490001280", "/no-such-page"];
const content = (page: Page, name: string) => page.locator(`meta[name="${name}"], meta[property="${name}"]`).evaluateAll((all) => all.map((m) => (m as HTMLMetaElement).content));
const canonical = (page: Page) => page.locator('link[rel="canonical"]').evaluateAll((all) => all.map((l) => l.getAttribute("href")));
/** The page as the server sends it, before any script runs. That is all some search engines read. */
const sent = async (page: Page, path: string) => {
  const html = await (await page.request.get(path)).text();
  await page.route("**/sent", (r) => r.fulfill({ contentType: "text/html", body: html.replace(/<script\b[\s\S]*?<\/script>/g, "") }));
  await page.goto("/sent");
};

test("every page names its one full web address, itself, what it is and its card", async ({ page }) => {
  const titles: string[] = [], words: string[] = [];
  for (const path of PAGES) {
    await sent(page, `${path}?from=a-link`);
    expect([path, await canonical(page)]).toEqual([path, [SITE + path]]);
    expect(await page.locator('head link[rel="canonical"]').count()).toBe(1);
    const title = await page.title();
    const [description, ...more] = await content(page, "description");
    expect(more).toEqual([]);
    expect(description.length).toBeGreaterThan(50);
    expect(description).not.toMatch(/\bsafe/i);
    titles.push(title), words.push(description);
    expect(await content(page, "og:title")).toEqual([title]);
    expect(await content(page, "og:description")).toEqual([description]);
    expect(await content(page, "og:url")).toEqual([SITE + path]);
    expect(await content(page, "og:type")).toEqual(["website"]);
    const [card, ...others] = await content(page, "og:image");
    expect(others).toEqual([]);
    expect(card.startsWith(`${SITE}/`)).toBe(true);
    const picture = await page.request.get(card.slice(SITE.length));
    expect([picture.status(), picture.headers()["content-type"]]).toEqual([200, "image/jpeg"]);
    // Only a family's own pages ask to stay out of search results.
    expect([path, await content(page, "robots")]).toEqual([path, /^\/(plan|letter)\//.test(path) ? ["noindex"] : /^\/school/.test(path) ? ["index"] : []]);
  }
  expect(new Set(titles).size).toBe(PAGES.length);
  expect(new Set(words).size).toBe(PAGES.length);
});

test("an address with no page behind it names none, and asks not to be listed", async ({ page }) => {
  for (const path of GONE) {
    await sent(page, path);
    expect([path, await canonical(page)]).toEqual([path, []]);
    const robots = await content(page, "robots");
    expect(robots.length).toBeGreaterThan(0);
    expect(new Set(robots)).toEqual(new Set(["noindex"]));
    expect(await page.title()).toBe("Dry Way Home");
  }
  // A real school whose map is not made yet opens, but a search engine is not sent to make 100,000 of them.
  await sent(page, "/school/360007705767");
  expect(await canonical(page)).toEqual([`${SITE}/school/360007705767`]);
  expect(await content(page, "robots")).toEqual(["noindex"]);
});

test("the tab keeps its name and the address stays right after the page's code runs, in both languages", async ({ page }) => {
  for (const [path, en, es] of [
    [`/school/${SAMPLE}`, "Creekside Elementary School at Martin Park", "Creekside Elementary School at Martin Park"],
    [`/plan/${SAMPLE}`, "Our flood plan: Creekside", "Nuestro plan para inundaciones: Creekside"],
    [`/letter/${SAMPLE}`, "Ask the school for its flood plan: Creekside", "Pídale a la escuela el plan que tiene para inundaciones: Creekside"],
  ]) {
    await page.goto(path);
    await expect(page).toHaveTitle(new RegExp(`^${en}.* \\| Dry Way Home$`));
    await page.getByRole("button", { name: "Español" }).click();
    await expect(page).toHaveTitle(new RegExp(`^${es}.* \\| Dry Way Home$`));
    expect(await canonical(page)).toEqual([SITE + path]);
    await page.getByRole("button", { name: "English" }).click();
  }
  // Nothing in English is left in the tab when a map can't be opened.
  await page.goto("/plan/nope");
  await page.getByRole("button", { name: "Español" }).click();
  await page.route(/\/(areas|api\/area)\//, (r) => r.fulfill({ status: 404, json: { error: "not-found" } }));
  await page.goto("/plan/990000000001");
  await expect(page.getByRole("alert").first()).toBeVisible();
  await expect(page).toHaveTitle("Dry Way Home");
  await page.unroute(/\/(areas|api\/area)\//);
  await page.getByRole("button", { name: "English" }).click();
  // Going from page to page never leaves the last page's address behind.
  await page.goto("/");
  await page.locator("footer").getByRole("link", { name: "Privacy" }).click();
  await expect(page).toHaveTitle("Privacy | Dry Way Home");
  await expect.poll(() => canonical(page)).toEqual([`${SITE}/privacy`]);
});

test("robots.txt names the sitemap and no other path", async ({ request }) => {
  const res = await request.get("/robots.txt");
  expect([res.status(), res.headers()["content-type"]]).toEqual([200, expect.stringContaining("text/plain")]);
  const lines = (await res.text()).split("\n").map((l) => l.trim()).filter(Boolean);
  expect(lines.map((l) => l.toLowerCase())).toEqual(["user-agent: *", "allow: /", `sitemap: ${SITE}/sitemap.xml`]);
});

test("the sitemap lists the real public pages, each one once, and each one opens and asks to be listed", async ({ page, request }) => {
  const res = await request.get("/sitemap.xml");
  expect([res.status(), res.headers()["content-type"]]).toEqual([200, expect.stringContaining("xml")]);
  const listed = [...(await res.text()).matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]);
  expect(new Set(listed).size).toBe(listed.length);
  expect(listed.slice(0, FIXED.length)).toEqual(FIXED.map((p) => SITE + p));
  const schools = listed.slice(FIXED.length).map((u) => u.slice(SITE.length));
  expect(schools).toHaveLength(50);
  for (const path of schools) {
    expect(path).toMatch(/^\/school\/\d{12}$/);
    expect(existsSync(`public/areas/${path.slice(8)}.json`)).toBe(true);
    const html = await (await request.get(path)).text();
    expect(html).toContain(`<link rel="canonical" href="${SITE}${path}"/>`);
    expect(html).not.toContain("noindex");
  }
  for (const path of FIXED) {
    await page.goto(path);
    expect(await canonical(page)).toEqual([SITE + path]);
  }
});

test("no link inside the site is broken", async ({ page, request }) => {
  test.slow();
  const from = new Map<string, string>();
  for (const path of PAGES) {
    await page.goto(path);
    await expect(page.locator("h1").first()).toBeVisible();
    await expect(page.locator("footer")).toBeVisible();
    // The family pages show their links once the map is in.
    if (/\d/.test(path)) await expect(page.locator(`main a[href*="${SAMPLE}"]`).first()).toBeVisible();
    for (const href of await page.locator("a[href], link[href], area[href]").evaluateAll((all) => all.map((a) => a.getAttribute("href")!))) {
      if (!/^(https?|mailto|tel|data):/.test(href)) from.set(new URL(href, `http://x${path}`).href.slice(8), path);
    }
  }
  expect(from.size).toBeGreaterThan(40);
  const broken: string[] = [];
  const spots = new Map<string, string[]>();
  for (const [link, path] of from) {
    const [file, spot] = link.split("#");
    const res = await request.get(file);
    if (res.status() !== 200) broken.push(`${link} on ${path}: ${res.status()}`);
    // A school page always answers 200, so its map has to be there too.
    const id = file.match(/^\/(?:school|plan|letter)\/(.*)$/)?.[1];
    if (id && (await request.get(`/areas/${id}.json`)).status() !== 200) broken.push(`${link} on ${path}: no map`);
    if (spot) spots.set(file, [...(spots.get(file) ?? []), spot]);
  }
  for (const [file, ids] of spots) {
    await page.goto(file);
    for (const id of ids) if (!(await page.locator(`[id="${id}"]`).count())) broken.push(`${file}#${id}: no such place on the page`);
  }
  expect(broken).toEqual([]);
});

// app.spec.ts runs the same check on the seven kinds of page above. These are what is shown when a page can't be.
for (const path of GONE)
  test(`${path} passes axe and fits the screen`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(path);
    await expect(page.locator("h1")).toBeVisible();
    if (path !== "/no-such-page") await expect(page.getByRole("alert").first()).toBeVisible();
    const { violations } = await new AxeBuilder({ page: page as never }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
