import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
const browser = await chromium.launch({ args: ['--no-sandbox'] });
const context = await browser.newContext({
  viewport: { width: 1512, height: 1000 },
  serviceWorkers: 'block',
});
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
try {
  await page.goto(process.env.VELLUM_TEST_URL || 'http://localhost:3001');
  await expect(page.locator('.vellum-prose')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'paper');
  await page.screenshot({ path: 'test-results/redesign-desktop.png' });
  // Right-click a non-active note: duplicate the intended target, not the current note.
  await page.locator('[data-folder-id="projects"] > button').first().click();
  await page.locator('.folders [data-note-id="ideas"]').click({ button: 'right' });
  await expect(page.getByRole('menu', { name: 'A garden of ideas', exact: true })).toBeVisible();
  await page.getByRole('menuitem', { name: 'Duplicate', exact: false }).click();
  await expect(page.getByLabel('Note title')).toHaveValue('A garden of ideas (copy)');
  // Editor menu opens an insert submenu and inserts a persistent smart table.
  await page.locator('.vellum-prose').click();
  await page.keyboard.press('Control+End');
  await page.locator('.vellum-prose').click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Insert block', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Smart table', exact: false }).click();
  await expect(page.locator('.table-block')).toHaveCount(1);
  await page.keyboard.press('Control+Alt+KeyT');
  await expect(page.locator('.table-block')).toHaveCount(2);
  // Note fullscreen hides all app chrome; editing and reading are independently selectable.
  await page.keyboard.press('Control+Shift+KeyF');
  await expect(page.locator('.studio-shell')).toHaveClass(/is-focus/);
  await expect(page.locator('.sidebar')).toBeHidden();
  await expect(page.locator('.topbar')).toBeHidden();
  await expect(page.locator('.focus-header')).toBeVisible();
  await page
    .locator('.focus-mode-switch')
    .getByRole('button', { name: 'Read', exact: true })
    .click();
  await expect(page.locator('.vellum-prose')).toHaveAttribute('contenteditable', 'false');
  await expect(
    page.getByText('A quiet place to read. Editing is locked.', { exact: false }),
  ).toHaveCount(0);
  await page.locator('.vellum-prose > p').first().click({ button: 'right' });
  await expect(page.getByRole('menuitem', { name: 'Bold', exact: false })).toBeDisabled();
  await expect(page.getByRole('menuitem', { name: 'Copy selection', exact: false })).toBeEnabled();
  await page.keyboard.press('Escape');
  await expect(page.locator('.studio-shell')).toHaveClass(/is-focus/);
  await page
    .locator('.focus-mode-switch')
    .getByRole('button', { name: 'Edit', exact: true })
    .click();
  await expect(page.locator('.vellum-prose')).toHaveAttribute('contenteditable', 'true');
  await page.keyboard.press('Escape');
  await expect(page.locator('.studio-shell')).not.toHaveClass(/is-focus/);
  // All four view shortcuts, focus shortcut, help search, and sidebar shortcut.
  await page.keyboard.press('Control+Shift+Digit2');
  await expect(page.getByLabel('Raw Markdown editor')).toBeVisible();
  await page.keyboard.press('Control+Shift+Digit3');
  await expect(page.locator('.mode-split')).toBeVisible();
  await page.keyboard.press('Control+Shift+Digit4');
  await expect(page.locator('.vellum-prose')).toHaveAttribute('contenteditable', 'false');
  await page.keyboard.press('Control+Shift+Digit1');
  await expect(page.locator('.vellum-prose')).toHaveAttribute('contenteditable', 'true');
  await page.keyboard.press('Control+Shift+KeyF');
  await expect(page.locator('.focus-header')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+/');
  await expect(page.getByRole('dialog', { name: 'Stay in your flow.' })).toBeVisible();
  await page.getByLabel('Search keyboard shortcuts').fill('table');
  await expect(page.locator('.shortcut-row')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+\\');
  await expect(page.locator('.studio-shell')).toHaveClass(/sidebar-collapsed/);
  await page.keyboard.press('Control+\\');
  // Context menu clamps to the viewport and can be operated with the keyboard.
  await page.mouse.click(1500, 950, { button: 'right' });
  const menu = page.locator('.context-menu');
  await expect(menu).toBeVisible();
  const box = await menu.boundingBox();
  assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= 1512 && box.y + box.height <= 1000);
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('.context-item:focus')).toHaveCount(1);
  await page.keyboard.press('Escape');
  // Mobile: no horizontal overflow, reachable fullscreen, and floating quick toolbar.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(350);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const toolbar = await page.locator('.quick-toolbar').boundingBox();
  assert.ok(toolbar.height < 70 && toolbar.y > 700);
  await page.screenshot({ path: 'test-results/redesign-mobile.png' });
  await page.keyboard.press('Control+Shift+KeyF');
  await expect(page.locator('.focus-header')).toBeVisible();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page
    .locator('.focus-mode-switch')
    .getByRole('button', { name: 'Read', exact: true })
    .click();
  await expect(page.locator('.format-toolbar')).toHaveCount(0);
  await page.screenshot({ path: 'test-results/redesign-mobile-focus.png' });
  await page.getByTitle('Exit note fullscreen').click();
  // Enhanced uploaded logo is loaded, not a broken placeholder.
  assert.ok(
    await page.evaluate(() => {
      const img = document.querySelector('.brand-mark img');
      return img.complete && img.naturalWidth > 0;
    }),
  );
  assert.deepEqual(errors, []);
  console.log(
    'PASS: spacious paper UI, targeted note menu, editor insert submenu, table shortcut, fullscreen edit/read, no read banner, mode shortcuts, searchable shortcut reference, sidebar toggle, menu bounds and keyboard navigation, mobile layout and logo.',
  );
} catch (error) {
  await page.screenshot({ path: 'test-results/redesign-failure.png' });
  console.error('Browser errors:', errors);
  throw error;
} finally {
  await browser.close();
}
