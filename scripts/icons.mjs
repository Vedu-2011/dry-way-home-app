// node scripts/icons.mjs -> the PNG icons, drawn from src/app/icon.svg
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";
const svg = readFileSync("src/app/icon.svg", "utf8");
const b = await chromium.launch();
for (const [path, size] of [["public/icon-192.png", 192], ["public/icon-512.png", 512], ["src/app/apple-icon.png", 180]]) {
  const p = await b.newPage({ viewport: { width: size, height: size } });
  await p.setContent(`<style>body{margin:0}svg{display:block}</style>${svg}`);
  await p.screenshot({ path });
}
await b.close();
