import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
const base = process.env.VELLUM_TEST_URL || 'http://localhost:3001';
const browser = await chromium.launch({ args: ['--no-sandbox'] });
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  serviceWorkers: 'block',
  acceptDownloads: true,
});
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
try {
  await page.goto(base);
  await expect(page.locator('.vellum-prose')).toBeVisible();
  await expect(page.locator('.code-block')).toHaveCount(1);
  await expect(page.locator('.data-block')).toHaveCount(2);
  await expect(page.locator('.vellum-prose a[href^="#wiki:"]')).toHaveCount(1);
  await page.screenshot({ path: 'test-results/desktop.png' });
  // Live formulas and chart inputs.
  const b1 = page.getByRole('textbox', { name: 'B1', exact: true });
  await b1.fill('2.5');
  await b1.blur();
  await expect(b1).toHaveValue('2.5');
  await expect(page.getByRole('textbox', { name: 'B7', exact: true })).toHaveValue('8.58');
  await page.getByLabel('Chart type').selectOption('line');
  await expect(page.locator('.recharts-line')).toHaveCount(1);
  // Raw / formatted sync.
  await page.getByLabel('View mode', {exact:true}).selectOption('raw');
  const raw = page.getByLabel('Raw Markdown editor');
  const original = await raw.inputValue();
  await raw.fill(original + '\n\n## A synced thought\n\nTwo-way Markdown works.');
  await page.getByLabel('View mode', {exact:true}).selectOption('formatted');
  await expect(page.locator('.vellum-prose h2').last()).toHaveText('A synced thought');
  // Read-only locks the editor, title, table, and equations.
  await page.getByLabel('View mode', {exact:true}).selectOption('readonly');
  await expect(page.locator('.vellum-prose')).toHaveAttribute('contenteditable', 'false');
  await expect(page.getByLabel('Note title')).toHaveAttribute('readonly', '');
  await expect(b1).toHaveAttribute('readonly', '');
  await page.getByTitle('More note actions').click();
  await page.getByRole('button', {name:'Graph explorer',exact:true}).click();
  await expect(page.getByLabel('Equation 1')).toHaveAttribute('readonly', '');
  await page.getByTitle('Close companion').click();
  await page.getByLabel('View mode', {exact:true}).selectOption('formatted');
  // Search.
  await page.keyboard.press('Control+k');
  await page.getByPlaceholder('Search notes, code, #tags, anything…').fill('calculus');
  await page.locator('.search-results button').filter({ hasText: 'Calculus, intuitively' }).click();
  await expect(page.getByLabel('Note title')).toHaveValue('Calculus, intuitively');
  // Settings theme persistence and CSS rejection.
  await page.getByRole('button', { name: 'Settings & appearance' }).click();
  await page.getByRole('button', { name: /Midnight OLED/ }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'midnight');
  await page.getByLabel('Custom CSS').fill('@import "https://example.org/x.css";');
  await page.getByRole('button', { name: 'Apply styles' }).click();
  await expect(page.locator('.error-text')).toBeVisible();
  await page.getByLabel('Custom CSS').fill('h2 { color: #80b8a2; }');
  await page.getByRole('button', { name: 'Apply styles' }).click();
  await page.getByRole('button', { name: /Paper Light/ }).click();
  await page.getByRole('button', { name: 'All set' }).click();
  // Slash command inserts a real custom table into a new note.
  await page.getByRole('button', { name: 'New note' }).click();
  await page.getByLabel('Note title').fill('Smoke test note');
  await page.locator('.vellum-prose').click();
  await page.keyboard.type('/table');
  await expect(page.locator('.insert-menu')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('.table-block')).toHaveCount(1);
  // Binary export is an actual file with Vellum magic.
  await page.getByRole('button', { name: 'Export note' }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export VLM', exact: true }).click();
  const download = await downloadPromise;
  const stream = await download.createReadStream();
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  assert.equal(Buffer.concat(chunks).subarray(0, 5).toString(), 'VLM01');
  await page.waitForTimeout(1000);
  await page.reload();
  await expect(page.getByLabel('Note title')).toHaveValue('Smoke test note');
  await expect(page.locator('.table-block')).toHaveCount(1);
  // Local history and recoverable trash.
  await page.getByTitle('More note actions').click();
  await page.getByRole('button', { name: 'Version history',exact:true }).click();
  await expect(page.locator('.history-layout')).toBeVisible();
  await page.getByTitle('Close dialog', { exact: true }).click();
  await page.getByTitle('More note actions').click();
  await page.getByRole('button', { name: 'Move to trash' }).click();
  await page.getByRole('button', { name: 'Trash', exact: true }).click();
  await expect(page.locator('.trash-item').filter({ hasText: 'Smoke test note' })).toBeVisible();
  await page.getByTitle('Restore note', { exact: true }).click();
  await page.getByTitle('Close dialog', { exact: true }).click();
  await page.keyboard.press('Control+k');
  await page.getByPlaceholder('Search notes, code, #tags, anything…').fill('Smoke test note');
  await page.locator('.search-results button').filter({ hasText: 'Smoke test note' }).click();
  await expect(page.locator('.table-block')).toHaveCount(1);
  // Mobile layout and lock do not show a full-screen formatting bar.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  const toolbar = await page.locator('.quick-toolbar').boundingBox();
  assert.ok(toolbar.height < 70);
  assert.ok(toolbar.y > 700);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await page.screenshot({ path: 'test-results/mobile.png' });
  await page.getByTitle('More note actions').click();
  await page.getByRole('button', {name:'Graph explorer',exact:true}).click();
  await expect(page.locator('.graph-mobile-panel')).toBeVisible();
  await page.getByLabel('Variable a amplitude').fill('2');
  await page.getByTitle('Close graph', { exact: true }).click();
  // Native installer preview route.
  await page.goto(base + '/installer-preview/');
  await page.getByRole('button', { name: 'Let’s begin' }).click();
  await page.getByLabel('Install directory preview').fill('D:\\Apps\\Vellum');
  await page.getByRole('button', { name: 'Preview install' }).click();
  await expect(page.getByText('The setup preview is complete.', { exact: false })).toBeVisible();
  await page.screenshot({ path: 'test-results/installer.png' });
  assert.deepEqual(errors, []);
  console.log(
    'PASS: editor, wiki links, formulas, live chart, two-way Markdown, read-only, search, themes, CSS rejection, slash insertion, binary export, persistence, mobile layout, graph drawer, installer preview.',
  );
} catch (error) {
  await page.screenshot({ path: 'test-results/failure.png' });
  console.error('Browser errors:', errors);
  throw error;
} finally {
  await browser.close();
}
