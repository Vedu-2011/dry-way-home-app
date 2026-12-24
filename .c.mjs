import { chromium } from "@playwright/test";
const b = await chromium.launch();
for (const [n, w, h] of [["phone", 375, 812], ["desk", 1440, 900]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.goto("http://localhost:3150/city"); await p.waitForTimeout(900);
  await p.screenshot({ path: `scratch-look/city-${n}.png`, fullPage: true });
}
await b.close();
