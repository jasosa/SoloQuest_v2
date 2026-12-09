import { expect, test, type Page } from '@playwright/test';
import { gotoQuest } from './helpers';

const shot = (page: Page, name: string) => page.screenshot({ path: `test-results/${name}.png` });
const URL = '/?quest=1&team=dwarf,elf,wizard&nosave=1&seed=5';
const large = (page: Page) =>
  page.addInitScript(() =>
    localStorage.setItem(
      'soloquest-quest-settings',
      JSON.stringify({ 'q01-the-trial': { largePrint: true } }),
    ),
  );
const size = (page: Page, sel: string) =>
  page
    .locator(sel)
    .first()
    .evaluate((e) => parseFloat(getComputedStyle(e).fontSize));

test.describe('large print (V3)', () => {
  test('off by default, on from Options, and it is kept', async ({ page }) => {
    await gotoQuest(page, URL);
    await expect(page.locator('.app.play.large')).toHaveCount(0);
    await page.getByTestId('settings-chip').click();
    const sw = page.getByTestId('large-print');
    await expect(sw).toHaveAttribute('aria-checked', 'false');
    await sw.click();
    await page.getByRole('button', { name: 'Done' }).click();
    await expect(page.locator('.app.play.large')).toHaveCount(1);
    await page.reload();
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.locator('.app.play.large')).toHaveCount(1);
  });

  test('Zargon card: 32 px numbers, 20 px text, targets 44 px, no page scroll', async ({
    page,
  }) => {
    await large(page);
    await gotoQuest(page, `${URL}&open=d1,d2`);
    await page.locator('.zargon-btn').click();
    await expect(page.getByTestId('statgrid')).toBeVisible();
    expect(await size(page, '.statgrid dd')).toBe(32);
    expect(await size(page, '.note .zdl dd')).toBeGreaterThanOrEqual(20);
    for (const b of await page.getByRole('dialog').getByRole('button').all()) {
      expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    const over = await page.evaluate(
      () =>
        document.documentElement.scrollHeight > 834 || document.documentElement.scrollWidth > 1194,
    );
    expect(over).toBe(false);
    await shot(page, 'largeprint-zargon');
  });

  test('monster note shows the numbers big', async ({ page }) => {
    await large(page);
    await gotoQuest(page, `${URL}&open=d1,d2`);
    await page.locator('.roster li button').first().click();
    await expect(page.getByTestId('statgrid')).toBeVisible();
    expect(await size(page, '.statgrid dd')).toBe(32);
    await shot(page, 'largeprint-monster-note');
  });
});

test.describe('eyes on the board (V3)', () => {
  test('a reveal washes the new squares and the strip names the monsters', async ({ page }) => {
    await gotoQuest(page, `${URL}&open=d1`);
    await page.locator('[data-door="d2"]').click();
    await page.getByRole('button', { name: 'Open the door' }).click();
    await expect(page.locator('.reveal-hl').first()).toBeAttached();
    await expect(page.getByTestId('what-changed')).toContainText('Revealed: 2 Orcs');
    // it plays once and ends clear
    await expect(page.locator('.reveal-hl').first()).toHaveCSS('opacity', '0', { timeout: 6000 });
    await shot(page, 'eyes-reveal');
  });

  test('reduced motion: the wash is still and nothing pulses', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await gotoQuest(page, `${URL}&open=d1`);
    await page.locator('[data-door="d2"]').click();
    await page.getByRole('button', { name: 'Open the door' }).click();
    await expect(page.locator('.reveal-hl').first()).toHaveCSS('opacity', '0.1');
  });
});

test('Home links to the previous version', async ({ page }) => {
  await page.goto('/?nosave=1');
  const a = page.getByTestId('home-v2');
  await expect(a).toHaveText('Previous version (v2)');
  await expect(a).toHaveAttribute('href', /v2\/$/);
  expect((await a.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await page.screenshot({ path: 'test-results/home-v2-link.png' });
});
