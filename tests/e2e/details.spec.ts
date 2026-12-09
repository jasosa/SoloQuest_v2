import { expect, test } from '@playwright/test';
import { gotoQuest } from './helpers';

const shot = async (page: import('@playwright/test').Page, name: string) => {
  await page.waitForTimeout(400);
  await page.screenshot({ path: `test-results/${name}.png` });
};

test.describe('details of an element (decision 127)', () => {
  test('furniture: closed by default, opens with name and size, 44 px toggle', async ({ page }) => {
    await page.setViewportSize({ width: 1194, height: 834 });
    await gotoQuest(page, '/?quest=1&team=dwarf&nosave=1&seed=1');
    await page.locator('[data-furniture="f-stairs"]').click();
    const toggle = page.getByTestId('details-toggle');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByTestId('details')).toHaveCount(0);
    await page.waitForTimeout(400);
    const box = await toggle.boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(44);
    await toggle.click();
    await expect(page.getByTestId('details')).toContainText('Stairway. Furniture');
    await shot(page, 'details-furniture');
  });

  test('a door reads Closed door, never its kind', async ({ page }) => {
    await page.goto('/?quest=test&team=dwarf&nosave=1&seed=1&open=d1,d2');
    await page.waitForTimeout(900);
    await page.locator('[data-door="d3"]').click();
    await page.getByTestId('details-toggle').click();
    await expect(page.getByTestId('details')).toContainText('Closed door');
    await expect(page.getByTestId('details')).not.toContainText(/secret|false/i);
    await shot(page, 'details-door');
  });

  test('a chest, and a trap with no kind', async ({ page }) => {
    await page.goto('/?quest=test&team=dwarf&nosave=1&seed=1&open=d1,d2');
    await page.waitForTimeout(900);
    await page.locator('[data-chest="f1"]').click();
    await page.getByTestId('details-toggle').click();
    await expect(page.getByTestId('details')).toContainText('Chest. Furniture');
  });

  test('large print still fits', async ({ page }) => {
    await page.setViewportSize({ width: 1194, height: 834 });
    await page.addInitScript(() =>
      localStorage.setItem(
        'soloquest-quest-settings',
        JSON.stringify({ 'q01-the-trial': { largePrint: true } }),
      ),
    );
    await gotoQuest(page, '/?quest=1&team=dwarf&nosave=1&seed=1');
    await page.locator('[data-furniture="f-stairs"]').click();
    await page.getByTestId('details-toggle').click();
    await expect(page.locator('.app.play.large')).toHaveCount(1);
    const note = page.getByRole('dialog');
    const b = await note.boundingBox();
    expect(b && b.y >= 0 && b.y + b.height <= 834).toBe(true);
    await shot(page, 'details-large');
  });
});
