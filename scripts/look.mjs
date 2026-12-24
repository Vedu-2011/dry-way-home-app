// node scripts/look.mjs <out dir> [base]: the front page at load, mid-walk, answer and below, phone and laptop, English and Spanish.
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
const [out, base = "http://localhost:3150"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
const jobs = [["375", 375, 812, "en"], ["1440", 1440, 900, "en"], ["es-375", 375, 812, "es"], ["es-1440", 1440, 900, "es"]];
await Promise.all(jobs.map(async ([tag, width, height, lang]) => {
  const c = await b.newContext({ viewport: { width, height }, deviceScaleFactor: width < 500 ? 2 : 1, locale: lang });
  await c.addInitScript((l) => localStorage.setItem("dwh:lang", l), lang);
  const p = await c.newPage();
  p.on("pageerror", (e) => console.log(tag, "ERROR", e.message));
  const shot = (name, o = {}) => p.screenshot({ path: `${out}/${name}-${tag}.jpg`, type: "jpeg", quality: 88, ...o });
  await p.goto(base);
  await p.waitForTimeout(2600);
  await shot("1-load");
  const t0 = Date.now();
  await p.locator("main button.button").first().click();
  await p.waitForTimeout(1500); await shot("2-walk");
  await p.waitForTimeout(1700); await shot("3-turn");
  await p.getByTestId("result").waitFor();
  console.log(tag, "answer after", Date.now() - t0, "ms (with screenshots)");
  await p.waitForTimeout(900);
  await shot("4-answer");
  await shot("5-page", { fullPage: true });
  const wide = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (wide > 0) console.log(tag, "SIDEWAYS", wide);
  if (lang === "en") for (const [n, u] of [["6-none", "/school/317122002477"], ["7-plan", "/plan/080249000128"], ["8-method", "/method"], ["9-letter", "/letter/080249000128"]]) {
    await p.goto(base + u); await p.waitForTimeout(n === "6-none" ? 5500 : 900); await shot(n);
  }
}));
await b.close();
