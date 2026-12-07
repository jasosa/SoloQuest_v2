import type { Locator, Page } from '@playwright/test';

/** Every quest opens with a "Start" message sheet (decision 67). Close it, as a player would. */
export async function dismissStart(page: Page): Promise<void> {
  const sheet = page.getByRole('dialog', { name: 'Start' });
  await page.locator('#board').waitFor();
  if (await sheet.isVisible()) await sheet.getByRole('button', { name: 'Continue' }).click();
}

/** Open a quest by URL and close its start sheet. */
export async function gotoQuest(page: Page, url: string): Promise<void> {
  await page.goto(url);
  await dismissStart(page);
}

/** Open the Quest sheet from the title band (no-op when it is open). */
export async function openQuestSheet(page: Page): Promise<void> {
  const chip = page.getByTestId('quest-chip');
  if ((await chip.getAttribute('aria-pressed')) !== 'true') await chip.click();
  await page.getByRole('dialog', { name: 'Quest sheet' }).waitFor();
}

export async function closeQuestSheet(page: Page): Promise<void> {
  const sheet = page.getByRole('dialog', { name: 'Quest sheet' });
  if (await sheet.isVisible()) await page.keyboard.press('Escape');
}

/** Open the end sheet (goal and ending) from the goal line of the title band. */
export async function openEndSheet(page: Page): Promise<void> {
  await page.getByTestId('goal-line').click();
  await page.getByRole('dialog', { name: 'Goal and ending' }).waitFor();
}

/** End the quest: open the end sheet, choose a way, answer the one confirmation. */
export async function endQuestWith(page: Page, way: string): Promise<void> {
  await openEndSheet(page);
  await page.getByRole('dialog').getByRole('button', { name: way, exact: true }).click();
  await page.getByTestId('end-confirm').click();
}

/** The quest card of a pack's quest page (Quest 1 is not Quest 10). */
export const questCard = (page: Page, number: number) =>
  page
    .locator('.qcard')
    .filter({ has: page.locator('.qnum', { hasText: new RegExp(`^Quest ${number}$`) }) });

/** From Home: Single Quest, the pack, the quest. Leaves the page where the heroes are chosen. */
export async function openQuest(
  page: Page,
  number: number,
  pack: 'core' | 'frozen-horror' = 'core',
): Promise<void> {
  await page.getByTestId('home-single').click();
  await page.getByTestId(`pack-${pack}`).click();
  await questCard(page, number).click();
  await page.getByTestId('choose-heroes').click();
}

/** From Home: Settings. */
export async function openSettings(page: Page): Promise<void> {
  await page.getByTestId('home-settings').click();
}

/** On the heroes page: choose the heroes and start (the quest, or a new game over a saved one). */
export async function newGame(page: Page, heroes: string[]): Promise<void> {
  for (const h of heroes) await page.getByRole('button', { name: h, exact: true }).click();
  await page.getByTestId('start-game').click();
}

/** The monster card with this name in the open kind of the Monsters tool. */
export const monsterCard = (page: Page, name: string | RegExp) =>
  page.locator('.mk-card').filter({
    has: page.locator('.mk-name', {
      hasText: typeof name === 'string' ? new RegExp(`^${name}$`) : name,
    }),
  });

/**
 * Turn the Monsters tool on and pick a monster: its kind row, then its card. The pick stays, so the
 * next taps on the board place that monster. Back to the list of kinds first when a kind is open.
 */
export async function pickMonster(
  page: Page,
  name: string | RegExp = 'Orc',
  kind: string | RegExp = 'Core game',
): Promise<void> {
  await page.locator('.ed-tools').getByRole('button', { name: 'Monsters', exact: true }).click();
  const back = page.getByRole('button', { name: 'Back to the kinds' });
  if (await back.isVisible()) await back.click();
  const row = page
    .getByTestId('monster-kind-list')
    .getByRole('button', { name: typeof kind === 'string' ? new RegExp(`^${kind}`) : kind });
  await row.click();
  await monsterCard(page, name).click();
}

/** In the editor: approve the open quest from the Approval card (Quest tab). Saves it. */
export async function approveOpenQuest(page: Page): Promise<void> {
  await page.getByRole('tab', { name: 'Quest', exact: true }).click();
  await page.getByTestId('approve').click();
  await page.getByTestId('withdraw').waitFor();
}

/** In the Textures dialog: the preview (eye) of a package, then its "Adjust pictures" sheet (packages with pictures to adjust). */
export async function openAdjust(page: Page, dlg: Locator, id: string): Promise<void> {
  await dlg.getByTestId(`preview-${id}`).click();
  await page.getByRole('button', { name: 'Adjust pictures' }).click();
}
