import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
const b = await chromium.launch({ args: ['--no-sandbox'] });
const p = await b.newPage({ serviceWorkers: 'block', acceptDownloads: true });
await p.goto(process.env.VELLUM_TEST_URL || 'http://localhost:3001');
await p.waitForSelector('.vellum-prose');
for (const [format, name, magic] of [
  ['md', 'Markdown', '# Physics'],
  ['html', 'Web page', '<!DOCTYPE'],
  ['txt', 'Plain text', 'Physics'],
  ['docx', 'Word document', 'PK'],
  ['pdf', 'PDF document', '%PDF'],
]) {
  await p.getByRole('button', { name: 'Export note' }).click();
  await p
    .locator('.export-format')
    .filter({ has: p.locator('.export-ext', { hasText: new RegExp('^\.' + format + '$') }) })
    .click();
  const promise = p.waitForEvent('download', { timeout: 45000 });
  await p.getByRole('button', { name: `Export ${format.toUpperCase()}`, exact: true }).click();
  const d = await promise;
  const stream = await d.createReadStream();
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  const bytes = Buffer.concat(chunks);
  assert.ok(bytes.subarray(0, 16).toString().startsWith(magic), `${format} magic`);
  console.log(`PASS: ${format.toUpperCase()} generated (${bytes.length} bytes)`);
}
await b.close();
