// The printed family plan as a picture for the home page: the real print page of /plan, filled in with made-up names and 555-01xx numbers.
//   node scripts/plan-picture.mjs [base]      (a running server)   writes public/plan-en.webp and plan-es.webp
import { chromium } from "@playwright/test";
import { writeFileSync } from "node:fs";
const base = process.argv[2] ?? "http://localhost:3155";
const ID = "080249000128";
const FILL = { en: { pickup: "Aunt Rosa", who: ["Dad", "Aunt Rosa", "Grandpa Leo"] }, es: { pickup: "Tía Rosa", who: ["Papá", "Tía Rosa", "Abuelo Leo"] } };
const b = await chromium.launch();
for (const lang of ["en", "es"]) {
  // Letter paper is 816 x 1056 at 96 dpi. The margins are the ones in globals.css: 11mm and 13mm.
  const [mx, my] = [49, 42];
  const c = await b.newContext({ viewport: { width: 816 - 2 * mx, height: 1056 - 2 * my }, deviceScaleFactor: 1.75, locale: lang });
  const { pickup, who } = FILL[lang];
  await c.addInitScript(([l, key, plan]) => { localStorage.setItem("dwh:lang", l); localStorage.setItem(key, plan); }, [lang, `dwh:plan:${ID}`, JSON.stringify({ start: null, meet: null, second: null, office: "555-0100", pickup, contacts: who.map((w, i) => ({ who: w, phone: `555-01${i + 1}${i + 4}` })) })]);
  const p = await c.newPage();
  await p.goto(`${base}/plan/${ID}`);
  await p.emulateMedia({ media: "print" });
  await p.waitForTimeout(1500);
  const tall = await p.evaluate(() => document.querySelector(".sheet").getBoundingClientRect().height);
  if (tall > 1056 - 2 * my + 1) throw new Error(`${lang}: the plan is ${tall}px, more than one page`);
  const png = (await p.screenshot()).toString("base64");
  const webp = await p.evaluate(async ([data, mx, my]) => {
    const img = new Image(); img.src = `data:image/png;base64,${data}`; await img.decode();
    const c = document.createElement("canvas"); c.width = 1428; c.height = 1848;
    const g = c.getContext("2d"); g.fillStyle = "#fffefb"; g.fillRect(0, 0, 1428, 1848); g.globalCompositeOperation = "multiply";
    g.drawImage(img, mx * 1.75, my * 1.75);
    return c.toDataURL("image/webp", 0.8).split(",")[1];
  }, [png, mx, my]);
  writeFileSync(`public/plan-${lang}.webp`, Buffer.from(webp, "base64"));
  console.log(lang, Math.round(tall), "px tall,", Math.round((webp.length * 0.75) / 1000), "kB");
  await c.close();
}
await b.close();
