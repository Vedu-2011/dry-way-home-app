// node scripts/icons.mjs [address] -> the PNG icons, drawn from src/app/icon.svg. With the address of a running copy, the link picture too.
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";
const svg = readFileSync("src/app/icon.svg", "utf8");
const b = await chromium.launch();
for (const [path, size] of [["public/icon-192.png", 192], ["public/icon-512.png", 512], ["src/app/apple-icon.png", 180]]) {
  const p = await b.newPage({ viewport: { width: size, height: size } });
  await p.setContent(`<style>body{margin:0}svg{display:block}</style>${svg}`);
  await p.screenshot({ path });
}
if (process.argv[2]) {
  const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  await p.goto(process.argv[2]);
  await p.waitForTimeout(2600);
  await p.addStyleTag({ content: "nav, header, .button { visibility: hidden }" });
  await p.screenshot({ path: "src/app/opengraph-image.jpg", type: "jpeg", quality: 88 });
}
await b.close();
