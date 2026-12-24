// node scripts/screenshots.mjs  (site running on 3150) -> docs/screenshots/design/
import { chromium } from "@playwright/test";
const base = process.env.BASE_URL ?? "http://localhost:3150";
const out = "docs/screenshots/design/";
const b = await chromium.launch();
const pages = { home: "/", dry: "tap", none: "/school/317122002477", inzone: "/school/120201203140", cannot: "/school/500042500423", plan: "/plan/080249000128", letter: "/letter/080249000128", method: "/method" };
await Promise.all([375, 1440, 1920].map(async (width) => {
  const p = await (await b.newContext({ viewport: { width, height: { 375: 812, 1440: 900, 1920: 1080 }[width] }, reducedMotion: "reduce" })).newPage();
  for (const [name, path] of Object.entries(pages)) {
    await p.goto(base + (path === "tap" ? "/" : path));
    if (path === "tap") await p.getByRole("button", { name: "Show the way around" }).click();
    await p.waitForTimeout(700);
    await p.screenshot({ path: `${out}${name}-${width}.png`, fullPage: name !== "home" });
  }
  if (width === 1440) {
    await p.goto(base + pages.plan);
    for (const i of [0, 1]) await p.locator("select").nth(i).selectOption({ index: i + 1 });
    await p.pdf({ path: "/tmp/plan.pdf", preferCSSPageSize: true, printBackground: true });
    await p.getByRole("button", { name: "Español" }).click();
    await p.goto(base);
    await p.waitForTimeout(500);
    await p.screenshot({ path: `${out}home-es-${width}.png` });
  } else {
    await p.goto(base);
    await p.getByRole("button", { name: "Español" }).click();
    await p.waitForTimeout(500);
    await p.screenshot({ path: `${out}home-es-${width}.png` });
  }
}));
await b.close();
