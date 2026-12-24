import { chromium } from 'playwright-core';
import { readFileSync } from 'fs';
const b = await chromium.launch({ channel: 'chrome' });
await Promise.all(['playroom','workshop','attic'].map(async (m) => {
  const p = await b.newPage({ viewport: { width: 1400, height: 1130 } });
  await p.setContent(`<body style="margin:0">${readFileSync(`shots/map_${m}.svg`, 'utf8')}`);
  await p.screenshot({ path: `shots/map_${m}.png` });
}));
await b.close();
