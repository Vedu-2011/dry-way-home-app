import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import AxeBuilder from "@axe-core/playwright";
import answerKey from "../../data/answer-key.json" with { type: "json" };
import city from "../../data/city.json" with { type: "json" };
import crossings from "../../data/crossings.json" with { type: "json" };
import near from "../../data/flood-check.json" with { type: "json" };
import national from "../../data/national.json" with { type: "json" };
import walks from "../../data/walks.json" with { type: "json" };
import results from "../../data/results.json" with { type: "json" };
import SAMPLE_AREA from "../../data/sample-area.json" with { type: "json" };
import { COPY } from "../../src/lib/copy";
import { expect, test, type Locator, type Page } from "@playwright/test";

const SAMPLE = "080249000128";
/** Five real schools in five states, one per kind of answer worth seeing. */
const SCHOOLS = [
  { id: "062664004012", state: "CA", kind: "dry-found" },
  { id: "120201203140", state: "FL", kind: "none" }, // the school itself is in the zone
  { id: "190354000056", state: "IA", kind: "usual-dry" },
  { id: "317122002477", state: "NE", kind: "none" },
  { id: "500042500423", state: "VT", kind: "unknown" }, // FEMA has no digital map there
];
const axe = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page: page as never }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
};
const neverSafe = async (page: Page) => expect(await page.locator("body").innerText()).not.toMatch(/\bsafe|\bsegur(?:[oa]s?|idad)\b|\ba salvo\b|sin peligro|libres? de/i);
const fits = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
const result = (page: Page) => page.getByTestId("result");

test("one tap: the finished walk is on screen within 10 seconds of page load", async ({ page }) => {
  await page.goto("/", { waitUntil: "commit" });
  const t0 = Date.now();
  const feet = (await page.locator("h1").innerText()).match(/[\d,]+(?= feet| ft)/i)![0];
  await page.getByRole("button", { name: "Show the way around" }).click();
  await expect(result(page)).toHaveAttribute("data-kind", "dry-found", { timeout: 10_000 });
  expect(Date.now() - t0).toBeLessThan(10_000);
  const map = page.getByRole("application");
  await expect(map).toBeInViewport({ ratio: 0.9 });
  await expect(map.getByText(`In the flood zone: ${feet} ft`)).toBeInViewport();
  await expect(map.getByText(/Outside the zone: /)).toBeInViewport();
  await expect(page.getByRole("link", { name: "Make my family plan" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Try your school" })).toBeVisible();
});

test("the national number shows once, below the first screen, and the first screen keeps the walk", async ({ page }) => {
  await page.goto("/");
  const box = page.getByTestId("national");
  await expect(page.getByText(`${national.zoneNearPct}%`)).toHaveCount(1);
  await expect(box).toContainText("within about half a mile (800 m, straight line)");
  await expect(box).not.toBeInViewport();
  await expect(page.locator("h1")).toContainText("feet of this walk to school is in a flood zone.");
  await box.scrollIntoViewIfNeeded();
  await page.getByRole("link", { name: "See a walk with no way around" }).click();
  await expect(result(page)).toHaveAttribute("data-kind", "none", { timeout: 15_000 });
});

test("a tap before the page's code has loaded still starts the walk", async ({ page }) => {
  await page.route("**/_next/static/**/*.js", async (r) => {
    await new Promise((done) => setTimeout(done, 2000));
    await r.continue();
  });
  await page.goto("/", { waitUntil: "commit" });
  await page.getByRole("button", { name: "Show the way around" }).click();
  await expect(result(page)).toBeVisible({ timeout: 10_000 });
});

for (const lang of ["en", "es"])
  test(`the pages fit from the smallest phone to a small laptop, ${lang}`, async ({ page }) => {
    await page.addInitScript((l) => localStorage.setItem("dwh:lang", l), lang);
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    for (const width of [320, 340, 390, 640, 768, 820, 1024]) {
      await page.setViewportSize({ width, height: 800 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${width}`).toBeLessThanOrEqual(0);
    }
  });

test("only the walk line moves: the first screen arrives once, nothing else moves by itself, and the answer does not wait for the line", async ({ page }) => {
  for (const path of ["/", "/method", "/city", "/plan/080249000128", "/letter/080249000128", "/school/317122002477"]) {
    await page.goto(path);
    await expect(page.locator("h1").first()).toBeVisible();
    if (path === "/") {
      // The entrance is short and plays once.
      const moves = await page.evaluate(() => document.getAnimations().map((m) => m.effect!.getComputedTiming()).map((m) => [Number(m.endTime), m.iterations]));
      for (const [end, times] of moves) {
        expect(end).toBeLessThanOrEqual(700);
        expect(times).toBe(1);
      }
      await page.waitForTimeout(800);
    }
    expect(await page.evaluate(() => document.getAnimations().length), path).toBe(0);
  }
  await page.goto("/");
  await expect(page.locator("main button.button")).toHaveCount(1);
  await page.getByRole("button", { name: "Show the way around" }).click();
  await expect(result(page)).toBeVisible({ timeout: 1500 });
  await expect(result(page).getByRole("heading")).toBeFocused();
  const map = page.getByRole("application");
  await expect(map.getByText(/In the flood zone: /)).toBeVisible();
  await expect(page.locator("[data-done]")).toHaveCount(1);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  const still = await map.innerHTML();
  await page.waitForTimeout(500);
  expect(await map.innerHTML()).toBe(still);
});

test("reduced motion shows the end at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator("h1")).toBeVisible();
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  await page.getByRole("button", { name: "Show the way around" }).click();
  await expect(result(page)).toBeVisible({ timeout: 700 });
});

test("a start tapped on the front page opens the full map with that start", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("button", { name: "Show the way around" }).click();
  await expect(result(page)).toBeVisible();
  await page.getByRole("application").click({ position: { x: 120, y: 260 } });
  await page.waitForURL(`**/school/${SAMPLE}`);
  await expect(result(page)).toBeVisible();
  await expect(page.getByText("This is the start you picked.")).toBeVisible();
});

test("a rough location is not used as a start", async ({ page, context }) => {
  const { lat, lon } = SAMPLE_AREA.school;
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: lat + 0.004, longitude: lon, accuracy: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`/school/${SAMPLE}`);
  await page.getByRole("button", { name: COPY.en.useLocation }).click();
  await expect(page.getByText("Your device only knows roughly where you are.")).toBeVisible();
  await context.setGeolocation({ latitude: lat + 0.004, longitude: lon, accuracy: 10 });
  await page.getByRole("button", { name: COPY.en.useLocation }).click();
  await expect(page.getByText("This is the start you picked.")).toBeVisible();
});

for (const path of ["/", `/plan/${SAMPLE}`, `/letter/${SAMPLE}`, "/method", "/city", "/privacy"])
  test(`${path} passes axe, fits the screen and never says safe`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(path);
    await expect(page.locator("h1")).toBeVisible();
    await axe(page);
    await fits(page);
    await neverSafe(page);
    await page.getByRole("button", { name: "Español" }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    await fits(page);
    await neverSafe(page);
  });

for (const s of SCHOOLS)
  test(`real school in ${s.state}: ${s.kind}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`/school/${s.id}`);
    await expect(result(page)).toHaveAttribute("data-kind", s.kind);
    await expect(page.getByTestId("safety")).toContainText("Never walk or drive through flood water");
    // An answer someone might follow never stands without its warning.
    const stays = s.kind === "usual-dry" || s.kind === "dry-found";
    await expect(result(page).getByText(COPY.en.notAll)).toHaveCount(stays ? 1 : 0);
    await axe(page);
    await fits(page);
    await neverSafe(page);
    if (!stays) return;
    await page.getByRole("button", { name: "Español" }).click();
    await expect(result(page).getByText(COPY.es.notAll)).toBeVisible();
    await fits(page);
  });

test("the start point and contacts never leave the browser", async ({ page }) => {
  const sent: string[] = [];
  page.on("request", (r) => sent.push(`${r.method()} ${r.url()} ${r.postData() ?? ""}`));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`/school/${SAMPLE}`);
  await expect(result(page)).toBeVisible();
  await page.getByRole("application").click({ position: { x: 120, y: 260 } });
  await expect(page.getByText("This is the start you picked.")).toBeVisible();
  const [x, y] = await page.evaluate((id) => JSON.parse(localStorage.getItem(`dwh:plan:${id}`)!).start as number[], SAMPLE);
  await page.getByRole("link", { name: "Make my family plan" }).click();
  await page.getByLabel("Name 1").fill("Aunt Example");
  await page.getByLabel("Phone 1").fill("555-0100");
  await page.reload();
  await expect(page.getByLabel("Name 1")).toHaveValue("Aunt Example");
  await expect(page.getByText("This map uses an example corner")).toHaveCount(0);
  const host = new URL(page.url()).host;
  for (const r of sent) {
    expect(new URL(r.split(" ")[1]).host).toBe(host);
    expect(r.startsWith("GET ")).toBe(true);
    for (const secret of [String(x), String(y), "Aunt", "555-0100"]) expect(decodeURIComponent(r)).not.toContain(secret);
  }
  await page.getByRole("button", { name: "Erase what I wrote" }).click();
  await expect(page.getByLabel("Name 1")).toHaveValue("");
});

test("the map answers to the keyboard", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`/school/${SAMPLE}`);
  await expect(result(page)).toBeVisible();
  await page.getByRole("application").focus();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("This is the start you picked.")).toBeVisible();
});

test("a search that could not finish is never shown as no such school", async ({ page }) => {
  let slow = true;
  await page.route("**/api/schools?*", (r) => r.fulfill({ json: slow ? { schools: [], loose: false, unfinished: true } : { schools: [], loose: false } }));
  await page.goto("/method");
  await page.getByLabel("School name and city").fill("Kolter Elementary Houston");
  await expect(page.getByText(COPY.en.searchUnfinished)).toBeVisible();
  await expect(page.getByText(COPY.en.searchNone)).toHaveCount(0);
  slow = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText(COPY.en.searchNone)).toBeVisible();
});

test("a stranger gets from a school name to a one-page plan", async ({ page }) => {
  // The school list is a live federal server, so the search answer is fixed here. The live one is checked by hand, see the handoff.
  await page.route("**/api/schools?*", (r) => r.fulfill({ json: { schools: [{ id: "062664004012", name: "Bel Aire Park Elementary", city: "Napa", state: "CA", lat: 38.3, lon: -122.3 }] } }));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("button", { name: "Show the way around" }).click();
  await page.getByRole("button", { name: "Try your school" }).click();
  await page.getByLabel("School name and city").fill("Bel Aire Napa");
  await page.getByRole("link", { name: /Bel Aire Park/ }).click();
  await expect(result(page)).toBeVisible();
  await page.getByRole("link", { name: "Make my family plan" }).click();
  for (const label of [COPY.en.meet, COPY.en.second]) {
    const box = page.getByLabel(label);
    if ((await box.evaluate((e) => e.tagName)) === "SELECT") await box.selectOption({ index: 1 });
    else await box.fill("The library");
  }
  const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
  expect(pdf.toString("latin1").match(/\/Type\s*\/Page\b/g)).toHaveLength(1);
});

for (const lang of ["en", "es"])
  for (const id of [SAMPLE, ...SCHOOLS.map((s) => s.id)])
    test(`printed plan is one page: ${id} ${lang}`, async ({ page }) => {
      await page.addInitScript((l) => localStorage.setItem("dwh:lang", l), lang);
      await page.goto(`/plan/${id}`);
      await expect(page.locator("html")).toHaveAttribute("lang", lang);
      await expect(page.locator(".sheet h1")).toBeVisible(); // the loading screen has an h1 too
      const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
      expect(pdf.toString("latin1").match(/\/Type\s*\/Page\b/g)).toHaveLength(1);
    });

test("says what went wrong when a map server is down, and tries again", async ({ page }) => {
  let down = true;
  await page.route("**/api/area/999999999999", (r) => r.fulfill(down ? { status: 503, json: { error: "flood" } } : { status: 404, json: { error: "not-found" } }));
  await page.goto("/school/999999999999");
  await expect(page.getByText(/Trying again now/)).toBeVisible();
  await expect(page.getByText(/FEMA’s flood map server isn’t answering/)).toBeVisible({ timeout: 10000 });
  await axe(page);
  down = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText(/couldn’t find that school/)).toBeVisible();
});

const NO_LINE = "999999999997";
test("a line that goes silent while a map loads ends in plain words and Try again", async ({ page }) => {
  let silent = true;
  await page.route("**/areas/*.json", (r) => (silent ? undefined : r.fulfill({ json: SAMPLE_AREA })));
  const asked = page.waitForRequest(`**/areas/${NO_LINE}.json`);
  await page.clock.install();
  await page.goto(`/school/${NO_LINE}`);
  await asked;
  await expect(page.getByText(COPY.en.loadingArea)).toBeVisible();
  await page.clock.fastForward(29_000);
  await expect(page.getByText(COPY.en.loadingArea)).toBeVisible();
  await page.clock.fastForward(2_000);
  await expect(page.getByRole("alert").filter({ hasText: COPY.en.areaError.slow })).toBeVisible();
  await expect(result(page)).toHaveCount(0);
  silent = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(result(page)).toBeVisible({ timeout: 15_000 });
});

test("a silent map lookup gets the full minute the page promises, and no more", async ({ page }) => {
  await page.route("**/areas/*.json", (r) => r.fulfill({ status: 404, body: "" }));
  const asked = page.waitForRequest(`**/api/area/${NO_LINE}`);
  await page.route("**/api/area/*", () => {});
  await page.clock.install();
  await page.goto(`/school/${NO_LINE}`);
  await asked;
  await page.clock.fastForward(50_000);
  await expect(page.getByText(COPY.en.loadingArea)).toBeVisible();
  await page.clock.fastForward(10_000);
  await expect(page.getByRole("alert").filter({ hasText: COPY.en.areaError.slow })).toBeVisible();
});

test("a map that stops halfway through is not waited for either", async ({ page }) => {
  let halfway = () => {};
  const began = new Promise<void>((yes) => (halfway = yes));
  const server = createServer((_, res) => (res.writeHead(200, { "Content-Type": "application/json" }), res.write('{"school":', () => halfway())));
  await new Promise<void>((up) => server.listen(0, "127.0.0.1", up));
  try {
    await page.route("**/areas/*.json", (r) => r.continue({ url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/` }));
    await page.clock.install();
    await page.goto(`/school/${NO_LINE}`);
    await began;
    await page.clock.fastForward(31_000);
    await expect(page.getByRole("alert").filter({ hasText: COPY.en.areaError.slow })).toBeVisible();
  } finally {
    server.closeAllConnections();
    server.close();
  }
});

test("a line that goes silent during a search says so, and Try again works", async ({ page }) => {
  let silent = true;
  await page.route("**/areas/*.json", (r) => r.fulfill({ status: 404, body: "" }));
  await page.route("**/api/area/*", (r) => r.fulfill({ status: 404, json: { error: "not-found" } }));
  await page.route("**/api/schools?*", (r) => (silent ? undefined : r.fulfill({ json: { schools: [{ id: "062664004012", name: "Bel Aire Park Elementary", city: "Napa", state: "CA", lat: 38.3, lon: -122.3 }] } })));
  await page.clock.install();
  await page.goto(`/school/${NO_LINE}`);
  const asked = page.waitForRequest("**/api/schools?*");
  await page.getByLabel("School name and city").fill("Bel Aire Napa");
  await page.clock.fastForward(400);
  await asked;
  await page.clock.fastForward(18_000);
  await expect(page.getByText(COPY.en.searching)).toBeVisible();
  await page.clock.fastForward(3_000);
  await expect(page.getByText(COPY.en.searchSlow)).toBeVisible();
  await expect(page.getByText(COPY.en.searching)).toHaveCount(0);
  silent = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await page.clock.fastForward(400);
  await expect(page.getByRole("link", { name: /Bel Aire Park/ })).toBeVisible();
});

for (const [w, h] of [[375, 812], [375, 667], [393, 659], [384, 640], [360, 640], [320, 568]])
  for (const lang of ["es", "en"] as const)
    test(`the first screen reads in order, and no words cover the walk: ${w}x${h} ${lang}`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await page.goto("/");
      if (lang === "es") await page.getByRole("button", { name: "Español" }).click();
      const c = COPY[lang];
      await expect(page.locator("h1")).toContainText(c.headline("")[1]);
      const box = async (l: Locator) => (await l.boundingBox())!;
      const sign = (text: string) => page.locator("svg text").filter({ hasText: new RegExp(`^${text}$`) }).first();
      const below = [page.getByRole("navigation"), page.locator("h1"), page.getByText(c.lead), page.getByRole("button", { name: c.walkButton }), page.getByText(c.before, { exact: true })];
      for (let i = 1; i < below.length; i++) {
        const [above, next] = [await box(below[i - 1]), await box(below[i])];
        expect(next.y).toBeGreaterThanOrEqual(above.y + above.height - 1);
      }
      const button = await box(page.getByRole("button", { name: c.walkButton }));
      expect(button.y + button.height).toBeLessThan(h);
      const last = await box(below.at(-1)!);
      for (const text of [c.school, c.start]) expect((await box(sign(text))).y).toBeGreaterThan(last.y + last.height);
    });

test("the big far-out picture waits until the map shows past the near one", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await expect(page.locator(".model-wide")).toHaveCount(0);
  await page.getByRole("button", { name: "Show the way around" }).click();
  for (let i = 0; i < 3; i++) await page.getByRole("button", { name: COPY.en.zoomOut }).click();
  await expect(page.locator(".model-wide")).toHaveCount(1);
});

test("Draw it again brings the map back into view on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto("/");
  await page.getByRole("button", { name: "Show the way around" }).click();
  const again = page.getByRole("button", { name: "Draw it again" });
  await again.scrollIntoViewIfNeeded();
  await again.click();
  await expect(page.getByRole("application")).toBeInViewport({ ratio: 0.95 });
});

test("one dropped request is tried again without asking", async ({ page }) => {
  let asked = 0;
  await page.route("**/api/area/999999999998", (r) => r.fulfill(++asked < 2 ? { status: 502, json: { error: "streets" } } : { json: SAMPLE_AREA }));
  await page.goto("/school/999999999998");
  await expect(result(page)).toBeVisible({ timeout: 15000 });
  expect(asked).toBe(2);
});

test("every hint in the plan fits its box on a phone, in both languages", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  for (const lang of ["en", "es"]) {
    await page.goto(`/plan/${SAMPLE}`);
    await page.evaluate((l) => localStorage.setItem("dwh:lang", l), lang);
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    const cut = await page.evaluate(async () => {
      await document.fonts.ready;
      const pen = document.createElement("canvas").getContext("2d")!;
      return [...document.querySelectorAll("input")].filter((i) => {
        const s = getComputedStyle(i);
        pen.font = s.font;
        return i.clientWidth > 0 && pen.measureText(i.placeholder).width > i.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight);
      }).map((i) => i.placeholder);
    });
    expect(cut).toEqual([]);
  }
});

test("the letter keeps the start point out and opens in a mail app with no address", async ({ page }) => {
  await page.goto(`/letter/${SAMPLE}`);
  await expect(page.getByRole("textbox", { name: /Your letter/ })).toHaveValue(/Dear Creekside Elementary/);
  expect(await page.getByRole("link", { name: "Open in my mail app" }).getAttribute("href")).toMatch(/^mailto:\?subject=What%20is/);
});

test("the plan opens with places filled in, and a family's own choice wins", async ({ page }) => {
  await page.goto(`/plan/${SAMPLE}`);
  const meet = page.getByLabel(COPY.en.meet);
  await expect(meet).not.toHaveValue("");
  await expect(page.getByText("I filled in two indoor places outside the zone")).toBeVisible();
  await meet.selectOption("");
  await page.reload();
  await expect(meet).toHaveValue("");
});

for (const lang of ["en", "es"] as const)
  test(`a picked place whose shortest walk crosses says so on the page, on paper and in the shared text: ${lang}`, async ({ page }) => {
    await page.addInitScript((l) => {
      localStorage.setItem("dwh:lang", l);
      Object.defineProperty(navigator, "share", { value: async (d: { text: string }) => void ((window as unknown as { sent: string }).sent = d.text) });
    }, lang);
    await page.goto(`/plan/${SAMPLE}`);
    const meet = page.getByLabel(COPY[lang].meet);
    await expect(meet).not.toHaveValue("");
    await expect(meet).not.toHaveValue("Boulder Mennonite Church"); // the nearest one on foot outside the zone, but its shortest walk crosses
    const warning = COPY[lang].spotWet("930 " + (lang === "es" ? "pies" : "ft"));
    await expect(page.getByText(warning)).toHaveCount(0);
    await meet.selectOption("Boulder Mennonite Church");
    await expect(page.getByText(warning)).toBeVisible();
    await neverSafe(page);
    await page.getByRole("button", { name: COPY[lang].share }).click();
    const sent = await page.evaluate(() => (window as unknown as { sent: string }).sent);
    expect(sent).toContain(`${COPY[lang].meet}: Boulder Mennonite Church (`);
    expect(sent).toContain(warning);
    await meet.selectOption("other:");
    await page.getByLabel(`${COPY[lang].meet}: ${COPY[lang].otherLabel}`).fill("Grandma");
    await expect(page.getByText(COPY[lang].spotOwn)).toBeVisible();
    const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
    expect(pdf.toString("latin1").match(/\/Type\s*\/Page\b/g)).toHaveLength(1);
    await fits(page);
  });

test("when only one place can be filled in, the plan asks the family to pick the other", async ({ page }) => {
  await page.goto("/plan/040034303003");
  await expect(page.getByLabel(COPY.en.meet)).toHaveValue("Naylor Middle School");
  await expect(page.getByLabel(COPY.en.second)).toHaveValue("");
  await expect(page.getByText(COPY.en.spotsOne)).toBeVisible();
});

test("a plan with too many places near the school says it did not check them all", async ({ page }) => {
  const words = page.getByText(COPY.en.spotsCut);
  await page.route("**/areas/120201203140.json", async (r) => {
    const area = await (await r.fetch()).json();
    const { places } = area;
    await r.fulfill({ json: { ...area, places: Array.from({ length: 400 }, (_, i) => ({ ...places[i % places.length], name: `Place ${i}` })) } });
  });
  await page.goto("/plan/120201203140");
  await expect(page.getByText(COPY.en.spotsWet)).toBeVisible();
  await expect(words).toBeVisible();
  await page.getByRole("button", { name: "Español" }).click();
  await expect(page.getByText(COPY.es.spotsCut)).toBeVisible();
});

test("the plan says a place was left empty only while both are empty", async ({ page }) => {
  await page.goto("/plan/120201203140"); // no indoor place whose shortest walk stays out here
  const empty = page.getByText("so I left these empty");
  await expect(empty).toBeVisible();
  await expect(page.getByText(COPY.en.spotsCut)).toHaveCount(0);
  await page.getByLabel(COPY.en.second).selectOption({ index: 1 });
  await expect(empty).toHaveCount(0);
  // The picked place crosses the zone, so nothing may hint that it is the one that stays out.
  await expect(page.getByText(COPY.en.spotsPick)).toBeVisible();
  await expect(page.getByText(COPY.en.spotsOne)).toHaveCount(0);
  await expect(page.getByText(COPY.en.askFirst)).toBeVisible();
});

for (const lang of ["en", "es"] as const)
  test(`the front page gives the share of walks and says which schools it covers: ${lang}`, async ({ page }) => {
    await page.addInitScript((l) => localStorage.setItem("dwh:lang", l), lang);
    await page.goto("/");
    const { k, n, pct } = walks.crosses!;
    const line = page.locator("p", { hasText: lang === "en" ? `${k} of ${n} (${pct}%) cross` : `${k} de ${n} (${pct}%) cruzan` });
    await expect(line).toHaveCount(1);
    await expect(line).toContainText(lang === "en" ? "within a half-mile walk" : "a media milla o menos a pie");
    await fits(page);
  });

test("after the answer, the front page still gives the same share of walks, once, in both languages", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("button", { name: "Show the way around" }).click();
  const { k, n, pct } = walks.crosses!;
  // Said once, in the blue band. The answer panel does not repeat it.
  const en = page.getByText(`within a half-mile walk. Where I could tell, ${k} of ${n} (${pct}%) cross a zone`);
  await expect(en).toBeVisible();
  await expect(en).toHaveCount(1);
  await page.getByRole("button", { name: "Español" }).click();
  await expect(page.getByText(`a media milla o menos a pie. Donde pude saberlo, ${k} de ${n} (${pct}%) cruzan una zona de alto riesgo de inundación`)).toBeVisible();
  await fits(page);
});

test("the method page shows the saved results", async ({ page }) => {
  await page.goto("/method");
  await expect(page.getByText(`${results.engine.passed} of ${results.engine.cases} checks on small made-up towns`)).toBeVisible();
  expect(results.crosscheck.schools).toBeGreaterThanOrEqual(20);
  await expect(page.getByText(`For ${results.crosscheck.schools} real schools`)).toBeVisible();
  // The sample and the national count show only once they are finished.
  await expect(page.getByText("What I found on real walks")).toHaveCount(walks.complete ? 1 : 0);
  if (walks.complete) await expect(page.getByText(`From ${walks.crosses!.k} of ${walks.crosses!.n} corners`)).toBeVisible();
  await expect(page.getByText(`${national.zoneNearPct}% have one within 800 m, straight line.`)).toHaveCount(1);
  await expect(page.getByTestId("dots")).toHaveAttribute("data-marks", String(walks.read));
  await expect(page.locator('[data-kind="none"] strong')).toHaveText(String(walks.noneFound));
  await expect(page.locator('[data-kind="unsure"] strong')).toHaveText(String(walks.crossCannotTell));
});

for (const lang of ["en", "es"])
  test(`the second answer-key score says it is not blind and that the first try got worse: ${lang}`, async ({ page }) => {
    await page.addInitScript((l) => localStorage.setItem("dwh:lang", l), lang);
    await page.goto("/method");
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    const { first, rerun } = answerKey;
    const again = page.locator("p, li", { hasText: `${rerun.first.pct}%` });
    await expect(again).toHaveCount(1);
    for (const s of lang === "en" ? ["not a blind test", "got worse", `failed on ${rerun.first.serverErrors}`] : ["no es una prueba a ciegas", "salió peor", `fallaron en ${rerun.first.serverErrors}`])
      await expect(again).toContainText(s);
    await expect(again).toContainText(`${rerun.retried.pct}%`);
    await expect(page.getByText(/from before the fix|de antes del arreglo/)).toHaveCount(0);
    await expect(page.locator("p, li", { hasText: `${first.pct}%` })).toHaveCount(1); // the blind score stays on the page
  });

for (const lang of ["en", "es"])
  test(`the real-flood check gives both shares and never blames the map or a school: ${lang}`, async ({ page }) => {
    await page.addInitScript((l) => localStorage.setItem("dwh:lang", l), lang);
    await page.goto("/method");
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    const { cases, withoutIda: rest, walks: w } = near;
    const box = page.getByTestId("flood-check");
    // The share with every flood never stands without the share that leaves Ida out.
    const shares = box.locator("p", { hasText: `${cases.pct}%` });
    await expect(shares).toHaveCount(1);
    for (const n of [cases.k, cases.n, `${cases.low}%`, `${cases.high}%`, rest.k, rest.n, `${rest.pct}%`]) await expect(shares).toContainText(String(n));
    const walked = box.locator("p", { hasText: `${w.pct}%` });
    for (const n of [`${w.k} ${lang === "en" ? "of them" : "de ellos"}`, w.n, `${w.low}%`, `${w.high}%`, `${w.noWay.k} ${lang === "en" ? "of" : "de"} ${w.noWay.n}`, w.picked, w.noCorner, w.cannotTell]) await expect(walked).toContainText(String(n));
    await expect(box).toContainText(lang === "en" ? "this is not a score for FEMA’s map" : "esto no es una calificación del mapa de FEMA");
    await expect(box).toContainText(lang === "en" ? "does not mean the school or the walk was under water" : "no quiere decir que la escuela o el camino quedara bajo el agua");
    await expect(page.locator("main")).not.toContainText(/(misses|no ve|se le escapa)[^.]{0,30}\d/);
  });

test("a saved plan opens with no internet", async ({ page, context }) => {
  await page.goto(`/plan/${SAMPLE}`);
  await page.getByLabel("Name 1").fill("Aunt Example");
  await expect(page.getByTestId("offline")).toContainText("opens on this device with no internet", { timeout: 20_000 });
  await context.setOffline(true);
  // A new tab, so nothing is left over in memory.
  const tab = await context.newPage();
  await tab.goto(`/plan/${SAMPLE}`);
  await expect(tab.getByLabel("Name 1")).toHaveValue("Aunt Example");
  await expect(tab.getByRole("img", { name: "Usual walk" })).toBeVisible();
  expect(await tab.evaluate(() => document.fonts.ready.then(() => document.fonts.check("700 20px 'Gabarito Variable'")))).toBe(true);
  await tab.getByRole("link", { name: "Back to the walk" }).click();
  await expect(result(tab)).toBeVisible({ timeout: 10_000 });
  // The installed app opens on the front page, and leads back to the plan.
  await tab.goto("/");
  await tab.getByRole("link", { name: "My plan" }).click();
  await expect(tab.getByLabel("Name 1")).toHaveValue("Aunt Example");
  // A school that was never saved says why it can't open.
  await tab.goto(`/school/${SCHOOLS[0].id}`);
  await expect(tab).toHaveURL(/\/\?offline=1$/);
  await expect(tab.getByRole("alert").filter({ hasText: "I can’t reach the internet" })).toBeVisible();
  await context.setOffline(false);
  await page.getByRole("button", { name: "Erase what I wrote" }).click();
  await expect.poll(() => page.evaluate(async (id) => !!(await caches.match(`/plan/${id}`)), SAMPLE)).toBe(false);
  // The other open tab must not hold on to what was erased.
  await expect(tab.getByLabel("Name 1")).toHaveCount(0);
  await tab.goto(`/plan/${SAMPLE}`);
  await expect(tab.getByLabel("Name 1")).toHaveValue("");
});

test("Saved shows even when the browser never answers the storage question, as in Firefox", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.storage.persist = () => ((window as { asked?: boolean }).asked = true, new Promise(() => {}));
  });
  await page.goto(`/plan/${SAMPLE}`);
  await expect(page.getByTestId("offline")).toContainText("Saved", { timeout: 20_000 });
  expect(await page.evaluate(() => (window as { asked?: boolean }).asked)).toBe(true);
});

test("erasing one tab's plan empties the plan in another tab", async ({ page, context }) => {
  const plan = `/plan/${SAMPLE}`;
  await page.goto(plan);
  await page.getByLabel("Name 1").fill("Aunt Example");
  const tab = await context.newPage();
  await tab.goto(plan);
  await tab.getByRole("button", { name: "Erase what I wrote" }).click();
  await expect(page.getByLabel("Name 1")).toHaveValue("");
  await page.getByLabel("Name 2").fill("B");
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain("Aunt Example");
});

test("erasing while the plan is still being saved leaves nothing behind", async ({ page, context }) => {
  await context.route(`**/letter/${SAMPLE}`, async (r) => (await new Promise((d) => setTimeout(d, 1500)), r.continue()));
  await page.goto(`/plan/${SAMPLE}`);
  await page.getByRole("button", { name: "Erase what I wrote" }).click();
  await page.waitForTimeout(3000);
  expect(await page.evaluate(async (id) => !!((await caches.match(`/plan/${id}`)) ?? (await caches.match(`/areas/${id}.json`))), SAMPLE)).toBe(false);
  await expect(page.getByTestId("offline")).toBeEmpty();
});

test("a saved plan opens when the map servers are down", async ({ page, context }) => {
  const area = await (await page.request.get(`/areas/${SCHOOLS[0].id}.json`)).json();
  // A school whose map is not shipped with the site: the file is missing, and the live lookup works once.
  await context.route(`**/areas/${SCHOOLS[0].id}.json`, (r) => r.fulfill({ status: 404, body: "" }));
  let up = true;
  await context.route(`**/api/area/${SCHOOLS[0].id}`, (r) => (up ? r.fulfill({ json: area }) : r.fulfill({ status: 502, json: { error: "flood" } })));
  await page.goto(`/plan/${SCHOOLS[0].id}`);
  await expect(page.getByTestId("offline")).toContainText("Saved", { timeout: 20_000 });
  up = false;
  await page.reload();
  await expect(page.getByLabel("Name 1")).toBeVisible();
});

test("the site can be installed", async ({ request }) => {
  const m = await (await request.get("/manifest.webmanifest")).json();
  expect(m.display).toBe("standalone");
  for (const i of m.icons) expect((await request.get(i.src)).ok()).toBe(true);
});

test("a phone set to Spanish opens in Spanish, until the family picks English", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ locale: "es-MX", baseURL });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(page.locator("h1")).toContainText(COPY.es.headline("")[1]);
  await page.getByRole("button", { name: "English" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.reload();
  await expect(page.locator("h1")).toContainText(COPY.en.headline("")[1]);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await context.close();
});

test("the tab name follows the language, also when the page is opened from a link", async ({ page }) => {
  const es = `${COPY.es.methodLink} | Dry Way Home`;
  await page.goto("/method");
  await expect(page).toHaveTitle("How this works | Dry Way Home");
  await page.getByRole("button", { name: "Español" }).click();
  await expect(page).toHaveTitle(es);
  await page.reload();
  await expect(page).toHaveTitle(es);
  await page.getByRole("navigation").getByRole("link", { name: "Dry Way Home" }).click();
  await expect(page.locator("h1")).toContainText(COPY.es.headline("")[1]);
  await page.waitForTimeout(1500);
  await expect(page).toHaveTitle("Dry Way Home");
  await page.getByRole("link", { name: COPY.es.methodLink }).first().click();
  await expect(page).toHaveTitle(es);
  // A title that arrives late must not put the English one back.
  await page.waitForTimeout(1500);
  await expect(page).toHaveTitle(es);
  await page.getByRole("button", { name: "English" }).click();
  await expect(page).toHaveTitle("How this works | Dry Way Home");
});

test("the Boulder list opens a school with no wait on a map server, and its numbers match the map", async ({ page }) => {
  await page.goto("/city");
  const top = city.schools[0];
  const rows = page.locator("ol > li:has(a[href^='/school/'])");
  await expect(rows).toHaveCount(city.schools.filter((s) => s.cross + s.around > 0).length);
  await expect(rows.first()).toContainText(`${top.cross + top.around} of ${top.corners} corners cross the zone.`);
  // Six show first. The button uncovers the rest, moves the keyboard to them and goes away.
  await expect(rows.filter({ visible: true })).toHaveCount(6);
  await page.getByRole("button", { name: /^Show all/ }).click();
  await expect(rows.nth(6).getByRole("link")).toBeFocused();
  await page.getByRole("button", { name: "Español" }).click();
  await expect(page).toHaveTitle("Todas las escuelas públicas de Boulder | Dry Way Home");
  await page.getByRole("button", { name: "English" }).click();
  const csv = await page.request.get("/city.csv");
  expect((await csv.text()).trim().split("\n")).toHaveLength(city.schools.length + 2);
  const asked: string[] = [];
  page.on("request", (r) => asked.push(r.url()));
  await rows.first().getByRole("link").click();
  await expect(page).toHaveURL(new RegExp(`/school/${top.id}$`));
  await expect(page.getByText(COPY.en.corners(top.cross + top.around, top.corners))).toBeVisible();
  expect(asked.filter((u) => u.includes("/api/"))).toEqual([]);
});

test("the five places match the count, open on a street map and download", async ({ page }) => {
  await page.goto("/city");
  await page.getByRole("link", { name: COPY.en.city.look.jump }).click();
  const box = page.locator("#look-first");
  await expect(box.getByRole("heading", { level: 2 })).toBeInViewport();
  await expect(box.getByText(COPY.en.city.look.lead(crossings.stuck, crossings.stuckSchools, crossings.opened, crossings.schools))).toBeVisible();
  await expect(box.locator("ol > li")).toHaveCount(crossings.picks.length);
  for (const [i, p] of crossings.picks.entries()) {
    const row = box.locator("ol > li").nth(i);
    await expect(row).toContainText(`${p.walks} `);
    await expect(row.getByRole("link")).toHaveAttribute("href", new RegExp(`mlat=${p.lat}&mlon=${p.lon}`));
  }
  await expect(box.getByText("can still flood")).toBeVisible();
  // The parts add up, and never to more than the city list's own count of walks with no way around.
  expect(crossings.picks.reduce((n, p) => n + p.walks, 0)).toBe(crossings.opened);
  expect(city.schools.reduce((n, s) => n + s.cross, 0)).toBe(crossings.stuck);
  const csv = (await (await page.request.get("/crossings.csv")).text()).trim().split("\n");
  expect(csv).toHaveLength(crossings.picks.length + 2);
});
