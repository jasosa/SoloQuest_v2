import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const q1 = readFileSync('src/content/quests/q01-the-trial.json', 'utf8');
const file = (name: string, text: string) => ({
  name,
  mimeType: 'application/json',
  buffer: Buffer.from(text),
});
const shot = async (page: Page, name: string) => {
  await page.waitForTimeout(300);
  await page.screenshot({ path: `test-results/${name}.png` });
};

test.describe('quest files, Quest check and the guide', () => {
  test('a broken file shows its errors and cannot be imported', async ({ page }) => {
    await page.goto('/?editor=1&nosave=1');
    const broken = JSON.parse(q1) as { doors: { a: number[] }[] };
    broken.doors[0]!.a = [0, 0];
    await page
      .getByLabel('Import file')
      .setInputFiles(file('broken.hqquest.json', JSON.stringify(broken)));
    const dialog = page.getByRole('dialog', { name: 'Quest check' });
    await expect(dialog.getByTestId('check-errors')).toBeVisible();
    await expect(dialog.getByTestId('check-errors').locator('li').first()).toContainText(
      'doors[0]',
    );
    await expect(dialog.getByTestId('check-import')).toHaveCount(0);
    await shot(page, 'quest-check-errors');
    const close = dialog.getByRole('button', { name: 'Close' });
    expect((await close.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await close.click();
    await expect(page.locator('li[data-quest]')).toHaveCount(0);
  });

  test('a good file imports, then exports as one file', async ({ page }) => {
    await page.goto('/?editor=1&nosave=1');
    await page.getByLabel('Import file').setInputFiles(file('q01.hqquest.json', q1));
    const dialog = page.getByRole('dialog', { name: 'Quest check' });
    await expect(dialog.getByTestId('check-clean')).toHaveText('No problems found');
    await shot(page, 'quest-check-clean');
    const imp = dialog.getByTestId('check-import');
    expect((await imp.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await imp.click();
    await expect(page.locator('li[data-quest]')).toHaveCount(1);
    const exp = page.getByTestId('export-quest');
    expect((await exp.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    const [dl] = await Promise.all([page.waitForEvent('download'), exp.click()]);
    expect(dl.suggestedFilename()).toBe('the-trial.hqquest.json');
    const out = JSON.parse(readFileSync((await dl.path())!, 'utf8')) as { title: string };
    expect(out.title).toBe('The Trial');
  });

  test('the editor Quest check button reads the open draft', async ({ page }) => {
    await page.goto('/?editor=1&nosave=1');
    await page.getByLabel('Import file').setInputFiles(file('q01.hqquest.json', q1));
    await page.getByTestId('check-import').click();
    await page
      .getByRole('button', { name: /^Open quest|Open The Trial/ })
      .first()
      .click();
    await page.getByTestId('quest-check').click();
    const dialog = page.getByRole('dialog', { name: 'Quest check' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByTestId('check-import')).toHaveCount(0);
  });

  test('a quest of your own that cannot be exported shows why', async ({ page }) => {
    const quest = JSON.parse(q1);
    // A door between two squares that are not next to each other: the quest builds, the export refuses.
    quest.doors[0].a = [0, 0];
    quest.id = 'user-ask';
    quest.title = 'Ask';
    await page.goto('/?editor=1');
    await expect(page.getByRole('heading', { name: 'Quest editor' })).toBeVisible();
    await page.evaluate(
      (q) =>
        new Promise<void>((resolve, reject) => {
          const open = indexedDB.open('soloquest-user-quests');
          open.onerror = () => reject(open.error);
          open.onsuccess = () => {
            const db = open.result;
            const tx = db.transaction('userQuests', 'readwrite');
            tx.objectStore('userQuests').put({
              id: q.id,
              title: q.title,
              number: q.number,
              updatedAt: Date.now(),
              quest: q,
            });
            tx.oncomplete = () => {
              db.close();
              resolve();
            };
            tx.onerror = () => reject(tx.error);
          };
        }),
      quest,
    );
    await page.goto('/');
    await page.getByTestId('home-single').click();
    await page.getByTestId('pack-mine').click();
    await page.getByRole('button', { name: /Ask/ }).first().click();
    await page.getByRole('button', { name: 'Choose heroes' }).click();
    await page.getByTestId('export-file').click();
    const dialog = page.getByRole('dialog', { name: 'The quest cannot be exported' });
    await expect(dialog.getByTestId('export-problems').locator('li').first()).toBeVisible();
    await shot(page, 'export-problems');
    await dialog.getByRole('button', { name: 'Close' }).click();
    await expect(dialog).toHaveCount(0);
  });

  test('the guide is on Home and on the editor start, at most six steps', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('home-guide').click();
    const steps = page.locator('[data-testid="guide"] li');
    expect(await steps.count()).toBeLessThanOrEqual(6);
    expect(await steps.count()).toBeGreaterThan(0);
    await shot(page, 'guide');
    await page.getByTestId('back').click();
    await page.goto('/?editor=1&nosave=1');
    await page.getByTestId('guide-card').click();
    await expect(page.getByTestId('guide')).toBeVisible();
  });
});
