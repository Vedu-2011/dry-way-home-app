// node scripts/card-shots.mjs <out folder>  (site running on 3150) -> the five gallery card pictures. Every name and number typed here is made up.
import { chromium } from "@playwright/test";
const base = process.env.BASE_URL ?? "http://localhost:3150";
const out = process.argv[2] ?? "docs/screenshots/cards";
const school = "080249000128";
const b = await chromium.launch();
const open = async (width, height, deviceScaleFactor = 1) => (await b.newContext({ viewport: { width, height }, deviceScaleFactor, reducedMotion: "reduce" })).newPage();
const save = (p, name) => p.screenshot({ path: `${out}/${name}.png` });
const tap = async (p) => {
  await p.goto(base);
  await p.getByRole("button", { name: "Show the way around" }).click();
  await p.getByRole("link", { name: "Make my family plan" }).waitFor();
  await p.waitForTimeout(800);
};
const fill = async (p) => {
  await p.goto(`${base}/plan/${school}`);
  await p.getByPlaceholder("Name", { exact: true }).first().fill("Aunt Example");
  await p.getByPlaceholder("Phone").nth(0).fill("(303) 555-0100");
  for (const [i, who] of ["Mom Example", "Neighbor Example"].entries()) {
    await p.getByLabel(`Name ${i + 1}`).fill(who);
    await p.getByLabel(`Phone ${i + 1}`).fill(`(303) 555-010${i + 1}`);
  }
  await p.getByLabel("Out of town").fill("Grandma Example");
  await p.getByLabel("Phone 3").fill("(505) 555-0103");
  await p.evaluate(() => document.activeElement.blur());
  await p.waitForTimeout(800);
};
await Promise.all([
  (async () => { const p = await open(1440, 992); await tap(p); await save(p, "home"); })(),
  (async () => {
    const p = await open(1440, 992);
    await p.goto(`${base}/school/${school}`);
    await p.getByRole("link", { name: "Make my family plan" }).waitFor();
    await p.waitForTimeout(800);
    await save(p, "walk");
  })(),
  (async () => { const p = await open(1120, 1450); await fill(p); await save(p, "plan"); })(),
  (async () => { const p = await open(1120, 1450); await p.goto(`${base}/letter/${school}`); await p.waitForTimeout(800); await save(p, "letter"); })(),
  (async () => {
    const p = await open(375, 780, 2);
    await fill(p);
    await p.getByTestId("offline").getByText("no internet").waitFor({ timeout: 20_000 });
    await p.context().setOffline(true);
    const tab = await p.context().newPage(); // a new tab, so the page really comes from the phone
    await tab.goto(`${base}/plan/${school}`);
    await tab.waitForTimeout(1000);
    await save(tab, "phone");
  })(),
]);
await b.close();
