/**
 * Prints the plan of every ready-made school, in English and Spanish, and checks it is one page and calls nothing safe.
 *   node scripts/plan-pages.mjs http://localhost:PORT [en|es] [school id]
 * Twice each: as it opens, and filled to the brim (the two places with the longest notes, every box written in).
 */
import { readdirSync } from "node:fs";
import { chromium } from "@playwright/test";

const [, , base, onlyLang, onlyId] = process.argv;
const ids = readdirSync("public/areas").filter((f) => /^\d+\.json$/.test(f)).map((f) => f.slice(0, -5));
const jobs = ["en", "es"].flatMap((lang) => ids.map((id) => ({ lang, id }))).filter((j) => (!onlyLang || j.lang === onlyLang) && (!onlyId || j.id === onlyId));
const browser = await chromium.launch();
const bad = [];
let done = 0;
const tallest = {};
const work = async () => {
  for (let j; (j = jobs.shift()); ) {
    const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
    await page.addInitScript((l) => localStorage.setItem("dwh:lang", l), j.lang);
    await page.goto(`${base}/plan/${j.id}`);
    await page.locator(`html[lang="${j.lang}"]`).waitFor();
    await page.locator(".sheet h1").waitFor(); // the loading screen has an h1 too
    const check = async (state) => {
      // How tall the plan is on paper: 8.5 x 11 in, less the margins in globals.css.
      await page.setViewportSize({ width: Math.floor(816 - (26 / 25.4) * 96), height: 1056 });
      await page.emulateMedia({ media: "print" });
      const tall = await page.evaluate(() => Math.ceil(document.querySelector(".sheet").getBoundingClientRect().height));
      await page.emulateMedia({ media: null });
      await page.setViewportSize({ width: 375, height: 812 });
      tallest[state] = Math.max(tallest[state] ?? 0, tall);
      const pages = (await page.pdf({ preferCSSPageSize: true, printBackground: true })).toString("latin1").match(/\/Type\s*\/Page\b/g).length;
      const text = await page.locator("body").innerText();
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (pages !== 1 || wide > 0 || /\bsafe|\bsegur(?:[oa]s?|idad)\b|\ba salvo\b|sin peligro|libres? de/i.test(text)) bad.push({ ...j, state, pages, wide, tall });
      done++;
    };
    await check("opens");
    const selects = page.locator("select");
    if (await selects.count()) {
      // Try every place once in the first box, and keep the two with the longest notes.
      const box = selects.first();
      const names = (await box.locator("option").evaluateAll((o) => o.map((x) => x.value))).filter((v) => v && v !== "other:");
      const sized = [];
      for (const n of names) {
        await box.selectOption(n);
        sized.push([n, (await box.locator("xpath=..").innerText()).length + n.length * 2]);
      }
      sized.sort((a, b) => b[1] - a[1]);
      await box.selectOption(sized[0][0]);
      await selects.nth(1).selectOption((sized[1] ?? sized[0])[0]);
    }
    for (const f of await page.locator("input.field:visible").all()) await f.fill("Alexandra Montgomery");
    await check("full");
    await page.close();
  }
};
await Promise.all([work(), work(), work()]);
await browser.close();
console.log(`${done} printed plans checked, ${bad.length} wrong, tallest`, tallest);
for (const b of bad) console.log(JSON.stringify(b));
process.exit(bad.length ? 1 : 0);
