// Turns public/icon.svg into the PNG sizes phones ask for. Run after editing the icon.
import { chromium } from 'playwright-core'; import { readFileSync } from 'node:fs'; const svg = readFileSync('public/icon.svg', 'utf8'), b = await chromium.launch({ channel: 'chrome' });
for (const s of [192, 512]) { const p = await b.newPage({ viewport: { width: s, height: s } }); await p.setContent(`<style>body{margin:0}svg{display:block;width:${s}px}</style>${svg}`); await p.screenshot({ path: `public/icon-${s}.png` }); } await b.close();
