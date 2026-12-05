import { chromium, expect } from '@playwright/test';
const b = await chromium.launch({ args: ['--no-sandbox'] });
const c = await b.newContext();
const p = await c.newPage();
p.on('pageerror', (e) => console.error(e));
await p.goto(process.env.VELLUM_TEST_URL || 'http://localhost:3001');
await p.waitForSelector('.vellum-prose');
await p.waitForFunction(
  async () => {
    const cache = await caches.open('vellum-meta-v1');
    const response = await cache.match('/__vellum_cache_state');
    return !!response && (await response.json()).active;
  },
  null,
  { timeout: 45000 },
);
await c.setOffline(true);
await p.reload();
await expect(p.getByLabel('Note title')).toHaveValue('Physics & Data Lab');
await expect(p.locator('.code-block')).toHaveCount(1);
console.log('PASS: production PWA reloads fully offline after integrity-checked cache warmup.');
await b.close();
