import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { strToU8, zipSync } from 'fflate';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { dismissStart, openAdjust, openSettings } from './helpers';

// Texture pack families, the dialog and the preview (decisions 99 and 125). A core package dresses every
// quest. An expansion package is made for one core package of its family and dresses only the quests of
// its box. The Frozen Horror package (fz-ah-2021) ships with the app and is made for core-ah-2021, which
// the player imports. Nothing is used by itself.
const FH0 = '/?quest=fh00-into-the-northlands&team=dwarf&seed=1&open=in,d1,look@9:9,d2,d3';
const FH_TUNNEL = `${FH0},d4,d5,d6,d7`;
const CORE_QUEST = '/?quest=1&team=dwarf&seed=1&open=d1';
const FH = '[data-pack="fz-ah-2021"]';
const FAMILY = '[data-family="core-ah-2021"]';

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

/** A pack file: a theme.json and one picture, `floor.png`. */
function packFile(manifest: Record<string, unknown>) {
  const buffer = Buffer.from(
    zipSync({
      'theme.json': strToU8(
        JSON.stringify({ format: 'sqtextures', version: 1, floor: ['floor.png'], ...manifest }),
      ),
      'floor.png': new Uint8Array(PNG),
    }),
  );
  return { name: `${manifest['id']}.sqtextures`, mimeType: 'application/zip', buffer };
}
const CORE = packFile({ id: 'core-ah-2021', name: 'Test core pack', family: 'ah-2021' });
const OTHER_CORE = packFile({ id: 'other-core', name: 'Other core pack', family: 'other-family' });
const OTHER_FAMILY_FH = packFile({
  id: 'fh-for-other',
  name: 'Frozen Horror for the other core',
  box: 'frozen-horror',
  extends: 'other-core',
  family: 'other-family',
});
/** Made for core-ah-2021, but of another family: a problem. */
const WRONG_FAMILY = packFile({
  id: 'fh-wrong',
  name: 'Wrong family',
  box: 'frozen-horror',
  extends: 'core-ah-2021',
  family: 'other-family',
});

async function openTextures(page: Page) {
  await page.goto('/');
  await openSettings(page);
  await page.getByRole('button', { name: /^Textures/ }).click();
  return page.getByRole('dialog', { name: 'Texture packs' });
}
type Pack = ReturnType<typeof packFile>;
const importFiles = (dlg: Locator, f: Pack | Pack[]) =>
  dlg.getByLabel('Texture pack file').setInputFiles(f);
const mark = (dlg: Locator, name: string) =>
  dlg.getByRole('button', { name: new RegExp(`^${name}: `) });

/** Import the core package, wait for the status marks, and use the family (core and Frozen Horror). */
async function useBoth(page: Page) {
  const dlg = await openTextures(page);
  await importFiles(dlg, CORE);
  await expect(mark(dlg, 'Frozen Horror')).toHaveAttribute('data-status', 'ok');
  await dlg.locator(FAMILY).getByRole('button', { name: 'AH-2021', exact: true }).click();
  await expect(dlg.getByTestId('applied')).toHaveText(
    'Core: Test core pack · Expansions: Frozen Horror',
  );
  return dlg;
}

test.describe('texture packs: families, dialog and preview (decisions 99 and 125)', () => {
  test('by default every quest, Frozen Horror included, uses the built-in drawn look', async ({
    page,
  }) => {
    await page.goto(FH0);
    await dismissStart(page);
    await expect(page.locator('[data-edge-door="ironEntry"]')).toHaveCount(1);
    await expect(page.locator('[data-room-tile="cageRoom"]')).toHaveCount(1);
    await expect(page.locator('[data-themed]')).toHaveCount(0);
    await page.screenshot({ path: 'test-results/fh-pack-off.png' });
  });

  test('the dialog shows only names and status: no captions, a red mark with its reason for the Frozen Horror package without its core', async ({
    page,
  }) => {
    const dlg = await openTextures(page);
    // the built-in row is in use; the rows have no captions, size, author or origin
    await expect(dlg.getByTestId('builtin')).toHaveAttribute('aria-pressed', 'true');
    await expect(dlg.getByTestId('applied')).toHaveText('Built-in look: no pack in use.');
    for (const old of [
      'For frozen-horror',
      'For the core game',
      'Official',
      'Fan-made',
      'Included with the app',
      'MB',
    ])
      await expect(dlg.getByTestId('pack-list')).not.toContainText(old);
    // the family block of the shipped package: the family, its Core Box (missing) and Frozen Horror
    const block = dlg.locator('[data-family="missing:core-ah-2021"]');
    await expect(block.getByRole('button', { name: 'AH-2021', exact: true })).toBeVisible();
    await expect(block.getByRole('button', { name: 'Core Box', exact: true })).toBeVisible();
    await expect(dlg.locator(FH).locator('.tx-row')).toHaveText('Frozen Horror');
    // red marks: the package and the family; the reason is plain words, the mark is a shape and has a name
    await expect(mark(dlg, 'Frozen Horror')).toHaveAttribute('data-status', 'problem');
    await expect(dlg.getByRole('button', { name: 'Frozen Horror: problem' })).toBeVisible();
    await expect(dlg.getByRole('button', { name: 'AH-2021: problem' })).toBeVisible();
    await expect(dlg.locator(FH).locator('.tx-mark svg path')).toHaveCount(1); // the cross
    await dlg.getByRole('button', { name: 'Frozen Horror: problem' }).click();
    await expect(dlg.getByTestId('reason-fz-ah-2021')).toHaveText(
      'Needs the core pack core-ah-2021. Import it.',
    );
    // tapping the row shows the reason too, and nothing is applied
    await dlg.locator(FH).locator('.tx-row').click();
    await expect(dlg.getByTestId('applied')).toHaveText('Built-in look: no pack in use.');
    await page.screenshot({ path: 'test-results/fh-pack-dialog.png' });
  });

  test('importing the core package turns the marks green; the family is selected with one tap', async ({
    page,
  }) => {
    const dlg = await openTextures(page);
    await importFiles(dlg, CORE);
    const family = dlg.locator(FAMILY);
    await expect(family.getByRole('button', { name: 'AH-2021: imported' })).toBeVisible();
    await expect(family.getByRole('button', { name: 'Core Box: imported' })).toBeVisible();
    await expect(family.getByRole('button', { name: 'Frozen Horror: imported' })).toBeVisible();
    // the expansion package sits under its core package
    await expect(family.locator('.tx-core + .tx-sub [data-pack="fz-ah-2021"]')).toBeVisible();
    // nothing is selected until the player taps the family
    await expect(dlg.getByTestId('builtin')).toHaveAttribute('aria-pressed', 'true');
    await family.getByRole('button', { name: 'AH-2021', exact: true }).click();
    await expect(dlg.getByTestId('applied')).toHaveText(
      'Core: Test core pack · Expansions: Frozen Horror',
    );
    await expect(dlg.getByTestId('builtin')).toHaveAttribute('aria-pressed', 'false');
    for (const name of ['AH-2021', 'Core Box', 'Frozen Horror'])
      await expect(family.getByRole('button', { name, exact: true })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    await page.screenshot({ path: 'test-results/fh-pack-family.png' });
  });

  test('an expansion package is optional inside the selected family, and refused outside it', async ({
    page,
  }) => {
    const dlg = await openTextures(page);
    await importFiles(dlg, CORE);
    const family = dlg.locator(FAMILY);
    const exp = family.getByRole('button', { name: 'Frozen Horror', exact: true });
    await expect(mark(dlg, 'Frozen Horror')).toHaveAttribute('data-status', 'ok');
    // the family is not selected: switching the expansion on is refused with the plain sentence
    await exp.click();
    await expect(dlg.getByRole('alert')).toHaveText(
      'Needs the pack Test core pack. Apply it first.',
    );
    await expect(dlg.getByTestId('applied')).toHaveText('Built-in look: no pack in use.');
    // select the family, switch the expansion off, then on again
    await family.getByRole('button', { name: 'AH-2021', exact: true }).click();
    await exp.click();
    await expect(dlg.getByTestId('applied')).toHaveText('Core: Test core pack');
    await expect(exp).toHaveAttribute('aria-pressed', 'false');
    await exp.click();
    await expect(dlg.getByTestId('applied')).toHaveText(
      'Core: Test core pack · Expansions: Frozen Horror',
    );
  });

  test('a package of another family is red with its reason, and the family is red with it', async ({
    page,
  }) => {
    const dlg = await openTextures(page);
    await importFiles(dlg, [CORE, WRONG_FAMILY]);
    await expect(dlg.getByRole('button', { name: 'Core Box: imported' })).toBeVisible();
    const wrong = dlg.locator('[data-pack="fh-wrong"]');
    await expect(wrong.locator('.tx-mark')).toHaveAttribute('data-status', 'problem');
    await wrong.locator('.tx-mark').click();
    await expect(dlg.getByTestId('reason-fh-wrong')).toHaveText(
      'Made for the family other-family, but Test core pack is of another family.',
    );
    // one red package makes the family red; the family can still be used with its good packages
    await expect(dlg.getByRole('button', { name: 'AH-2021: problem' })).toBeVisible();
    await dlg.locator(FAMILY).getByRole('button', { name: 'AH-2021', exact: true }).click();
    await expect(dlg.getByTestId('applied')).toHaveText(
      'Core: Test core pack · Expansions: Frozen Horror',
    );
  });

  test('two files are imported at once; a second family is a block of its own and is selected alone', async ({
    page,
  }) => {
    const dlg = await openTextures(page);
    await importFiles(dlg, [CORE, OTHER_CORE, OTHER_FAMILY_FH]);
    await expect(dlg.getByRole('status').first()).toContainText(
      'Added Test core pack, Other core pack',
    );
    await expect(dlg.locator('[data-family="other-core"]')).toBeVisible();
    await expect(dlg.locator(FAMILY)).toBeVisible();
    await dlg
      .locator('[data-family="other-core"]')
      .getByRole('button', { name: 'OTHER-FAMILY', exact: true })
      .click();
    await expect(dlg.getByTestId('applied')).toHaveText(
      'Core: Other core pack · Expansions: Frozen Horror for the other core',
    );
    // selecting the first family replaces it: the expansion package of the other family stops
    await dlg.locator(FAMILY).getByRole('button', { name: 'AH-2021', exact: true }).click();
    await expect(dlg.getByTestId('applied')).toHaveText(
      'Core: Test core pack · Expansions: Frozen Horror',
    );
  });

  test('a pack file that is an expansion package with no core package is refused with a sentence', async ({
    page,
  }) => {
    const dlg = await openTextures(page);
    await importFiles(
      dlg,
      packFile({ id: 'lonely', name: 'Lonely', box: 'frozen-horror', family: 'ah-2021' }),
    );
    await expect(dlg.getByRole('alert')).toContainText(
      'An expansion pack needs the core pack it is made for',
    );
    await expect(dlg.locator('[data-pack="lonely"]')).toHaveCount(0);
    await importFiles(dlg, packFile({ id: 'bossy', name: 'Bossy', extends: 'core-ah-2021' }));
    await expect(dlg.getByRole('alert')).toContainText('A core pack cannot extend another pack');
  });

  test('the core package and the Frozen Horror package together: core pictures everywhere, Frozen Horror pictures in Frozen Horror quests only', async ({
    page,
  }) => {
    await useBoth(page);
    await page.screenshot({ path: 'test-results/fh-pack-both-dialog.png' });
    await page.goto(FH0);
    await dismissStart(page);
    await expect(page.locator('[data-themed="floor"]').first()).toBeAttached();
    await expect(
      page.locator('[data-edge-door="ironEntry"] image[data-themed="edge-door"]'),
    ).toHaveCount(1);
    await expect(
      page.locator('[data-board-tile="iceCaveEntrance"] image[data-tile-picture]'),
    ).toHaveCount(1);
    await expect(
      page.locator('[data-room-tile="cageRoom"] image[data-tile-picture="cageRoom"]'),
    ).toHaveCount(1);
    await page.waitForTimeout(800);
    await page.screenshot({ path: 'test-results/fh-pack-on.png' });
    await page.goto(CORE_QUEST);
    await expect(page.locator('#board')).toBeVisible();
    await expect(page.locator('[data-themed="floor"]').first()).toBeAttached();
    await expect(
      page.locator(
        '[data-themed="tile"], [data-themed="edge-door"], [data-themed="tunnel"], [data-themed="token"]',
      ),
    ).toHaveCount(0);
  });

  test('ice tunnels use the picture of their design', async ({ page }) => {
    await useBoth(page);
    await page.goto(FH_TUNNEL);
    await dismissStart(page);
    await expect(page.locator('[data-tunnel="tun3:b"] image[data-themed="tunnel"]')).toHaveCount(1);
  });

  test('the Built-in row stops the whole family, and the drawn look is back', async ({ page }) => {
    const dlg = await useBoth(page);
    await dlg.getByTestId('builtin').click();
    await expect(dlg.getByRole('status')).toContainText('Frozen Horror');
    await expect(dlg.getByTestId('applied')).toHaveText('Built-in look: no pack in use.');
    await expect(dlg.getByTestId('builtin')).toHaveAttribute('aria-pressed', 'true');
    await page.goto(FH0);
    await dismissStart(page);
    await expect(page.locator('[data-edge-door="ironEntry"]')).toHaveCount(1);
    await expect(page.locator('[data-themed]')).toHaveCount(0);
  });

  test('switching only the Frozen Horror package off leaves the core package', async ({ page }) => {
    const dlg = await useBoth(page);
    await dlg.locator(FH).getByRole('button', { name: 'Frozen Horror', exact: true }).click();
    await expect(dlg.getByTestId('applied')).toHaveText('Core: Test core pack');
    await page.goto(FH0);
    await dismissStart(page);
    await expect(page.locator('[data-themed="floor"]').first()).toBeAttached();
    await expect(page.locator('[data-themed="edge-door"]')).toHaveCount(0);
  });

  test('both packages stay in use after a reload', async ({ page }) => {
    await useBoth(page);
    await page.goto(FH0);
    await dismissStart(page);
    // wait until the board is dressed (the pictures are read from the app) before leaving the page
    await expect(page.locator('[data-themed="edge-door"]')).toHaveCount(1);
    await page.reload();
    await dismissStart(page);
    await expect(page.locator('[data-themed="edge-door"]')).toHaveCount(1);
    await expect(page.locator('[data-themed="floor"]').first()).toBeAttached();
  });

  test('the preview of the Frozen Horror package shows what replaces what: every picture loads, the built-in drawing is on the left', async ({
    page,
  }) => {
    const dlg = await openTextures(page);
    await dlg.getByTestId('preview-fz-ah-2021').click();
    const prev = page.getByRole('dialog', { name: 'Preview: Frozen Horror' });
    await expect(prev.getByTestId('pairs-summary')).toContainText('Replaces 32 built-in drawings');
    // the elements that are not in the core game, with their sizes
    for (const id of [
      'tile.iceVault.0',
      'tile.iceVault.1',
      'tile.icyRiver.0',
      'tile.icyRiver.1',
      'tile.iceSlide.0',
      'tile.slipperyIce.3',
      'tunnel.3',
      'edgeDoor.ironEntry',
      'edgeDoor.woodenExit',
      'enemy.iceGremlin',
      'enemy.frozenHorror',
      'block.single',
    ])
      await expect(prev.locator(`[data-pair="${id}"]`)).toBeVisible();
    await expect(prev.locator('[data-pair="tile.iceVault.0"] .pp-name')).toHaveText(
      'Ice Vault 2 x 3',
    );
    await expect(prev.locator('[data-pair="furniture.table"]')).toHaveCount(0); // a core element
    // the built-in drawing on the left of every pair, and a picture on the right that really loads
    await expect(prev.locator('[data-pair-builtin]')).toHaveCount(32);
    const images = prev.locator('[data-pair-image]');
    await expect(images).toHaveCount(32);
    await expect
      .poll(() =>
        images.evaluateAll(
          (els) => els.filter((e) => (e as HTMLImageElement).naturalWidth > 0).length,
        ),
      )
      .toBe(32);
    // what it leaves out keeps the built-in look
    await expect(prev.getByTestId('pairs-kept')).toContainText('Ice tunnel 4');
    // the shipped package cannot be deleted; its enemy, tile, door and tunnel pictures can be adjusted
    await expect(prev.getByRole('button', { name: 'Delete' })).toHaveCount(0);
    await expect(prev.getByRole('button', { name: 'Adjust pictures' })).toBeVisible();
    await page.screenshot({ path: 'test-results/fh-pack-preview.png' });
    // Export gives the file
    const download = page.waitForEvent('download');
    await prev.getByRole('button', { name: 'Export' }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe('fz-ah-2021.sqtextures');
    expect(statSync(await file.path()).size).toBeGreaterThan(1_000_000);
  });

  test('the preview of a core package lists what it replaces and what keeps the built-in look, and it can be deleted', async ({
    page,
  }) => {
    const dlg = await openTextures(page);
    await importFiles(dlg, CORE);
    await dlg.getByTestId('preview-core-ah-2021').click();
    const prev = page.getByRole('dialog', { name: 'Preview: Test core pack' });
    await expect(prev.locator('[data-pair="floor"]')).toBeVisible();
    await expect(prev.locator('[data-pair-builtin="floor"]')).toBeVisible();
    await expect(
      prev.locator('[data-pair="floor"] img').evaluate((e) => (e as HTMLImageElement).complete),
    ).resolves.toBe(true);
    await expect(prev.getByTestId('pairs-kept')).toContainText('The board');
    await expect(prev.getByTestId('pairs-kept')).toContainText('Table 3 x 2');
    await prev.getByRole('button', { name: 'Delete', exact: true }).click();
    await prev.getByRole('button', { name: 'Really delete' }).click();
    await expect(dlg.locator(FAMILY)).toHaveCount(0);
  });

  test('Preview of the Frozen Horror pack shows its own slots and lists only what is missing', async ({
    page,
  }) => {
    const dlg = await openTextures(page);
    await openAdjust(page, dlg, 'fz-ah-2021');
    const prev = page.getByRole('dialog', { name: 'Preview: Frozen Horror' });
    const sample = prev.getByTestId('pack-sample');
    await expect(sample).toBeVisible();
    await expect(sample.locator('[data-slot^="enemy."]')).toHaveCount(8);
    await expect(
      sample.locator('[data-slot^="edgeDoor."] image[data-themed="edge-door"]'),
    ).toHaveCount(2);
    await expect(sample.locator('[data-slot^="tunnel."] image[data-themed="tunnel"]')).toHaveCount(
      3,
    );
    await expect(sample.locator('image[data-themed="tile"]')).toHaveCount(18);
    // only what the pack should cover and does not: no core slot
    const missing = prev.getByTestId('pack-missing');
    await expect(missing).toContainText('tunnel design 4');
    await expect(missing).not.toContainText('monster');
    await expect(missing).not.toContainText('furniture');
    await expect(missing).not.toContainText('board picture');
    // adjust an enemy picture
    await sample.locator('[data-slot="enemy.yeti"]').click();
    await expect(prev.getByLabel('Picture to adjust')).toHaveValue('enemy.yeti');
    await prev.getByRole('button', { name: 'Size: more' }).click();
    await expect(prev.getByText('Unsaved changes')).toBeVisible();
  });

  test('Preview: tile pictures are in the Adjust list, a tap on a tile picks its row', async ({
    page,
  }) => {
    const dlg = await openTextures(page);
    await openAdjust(page, dlg, 'fz-ah-2021');
    const prev = page.getByRole('dialog', { name: 'Preview: Frozen Horror' });
    const sample = prev.getByTestId('pack-sample');
    const list = prev.getByLabel('Picture to adjust');
    await expect(list.locator('optgroup[label="Tiles"] option')).toHaveCount(18);
    await expect(list.locator('option[value="tile.iceVault.2x3"]')).toHaveText('Ice vault 2x3');
    await expect(list.locator('option[value="tile.scepterRoom"]')).toHaveText('Scepter room');
    await sample.locator('[data-slot="tile.iceVault.3x4"]').click();
    await expect(list).toHaveValue('tile.iceVault.3x4');
    await prev.getByRole('button', { name: 'Size: more' }).click();
    await expect(prev.getByText('Unsaved changes')).toBeVisible();
    await prev.screenshot({ path: 'test-results/pack-adjust-tiles.png' });
  });

  test('Preview check warns about small enemy, edge door and tunnel pictures', async ({ page }) => {
    const dlg = await openTextures(page);
    await importFiles(dlg, CORE);
    await importFiles(
      dlg,
      packFile({
        id: 'tiny-fh',
        name: 'Tiny Frozen Horror',
        box: 'frozen-horror',
        extends: 'core-ah-2021',
        family: 'ah-2021',
        enemy: { yeti: 'floor.png' },
        edgeDoor: { ironEntry: 'floor.png' },
        tunnel: { '1': 'floor.png' },
        tile: { scepterRoom: { file: 'floor.png', cells: [4, 4] } },
      }),
    );
    await openAdjust(page, dlg, 'tiny-fh');
    const prev = page.getByRole('dialog', { name: 'Preview: Tiny Frozen Horror' });
    const warnings = prev.locator('.pv-warnings li');
    await expect(warnings).toHaveCount(4);
    await expect(warnings.nth(0)).toContainText('enemy yeti: 1 x 1 px');
    await expect(warnings.nth(1)).toContainText('edge door ironEntry: 1 x 1 px');
    await expect(warnings.nth(2)).toContainText('tunnel design 1: 1 x 1 px');
    await expect(warnings.nth(3)).toContainText('tile scepterRoom 4x4: 1 x 1 px');
    await prev.screenshot({ path: 'test-results/pack-check-warnings.png' });
  });

  test('editor: tokens, tiles and doors are pictures once both are used, and Textures off draws the built-in look', async ({
    page,
  }) => {
    await useBoth(page);
    await page.goto('/?editor=1');
    await page.getByRole('button', { name: /^Open quest/ }).click();
    const sel = page.getByLabel('Bundled quest');
    const label = await sel
      .locator('option')
      .filter({ hasText: /Deadly Depths/ })
      .first()
      .innerText();
    await sel.selectOption({ label });
    await page.getByRole('button', { name: 'Make a copy', exact: true }).click();
    await page.getByRole('button', { name: 'Open it', exact: true }).click();
    await expect(page.locator('image[data-themed="token"]').first()).toBeAttached();
    await expect(
      page.locator('[data-room-tile="frozenCrypt"] image[data-tile-picture]'),
    ).toHaveCount(1);
    await expect(
      page.locator('[data-edge-door] image[data-themed="edge-door"]').first(),
    ).toBeAttached();
    await page.getByRole('button', { name: /^Textures: on/ }).click();
    await expect(page.locator('image[data-themed]')).toHaveCount(0);
  });

  // An edge door: the door on the wall line, its arrow outside the board and pointing out, nothing clipped.
  /** The door picture (and the arrow half of the entry) must lie inside the map area. */
  async function expectInsideMap(page: Page, doorSel: string, clipSel: string) {
    const clip = (await page.locator(clipSel).boundingBox())!;
    for (const i of await page
      .locator(doorSel)
      .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()))) {
      expect(i.x).toBeGreaterThanOrEqual(clip.x - 0.5);
      expect(i.y).toBeGreaterThanOrEqual(clip.y - 0.5);
      expect(i.right).toBeLessThanOrEqual(clip.x + clip.width + 0.5);
      expect(i.bottom).toBeLessThanOrEqual(clip.y + clip.height + 0.5);
    }
  }
  /** The picture straddles the wall: its arrow half is outside the board, its door half inside. */
  function expectStraddles(
    i: { x: number; y: number; width: number; height: number },
    b: { x: number; y: number; width: number; height: number },
    side: 'w' | 'e' | 'n' | 's',
  ) {
    const tol = 6;
    if (side === 'w') {
      expect(i.x).toBeLessThan(b.x - tol);
      expect(i.x + i.width).toBeGreaterThan(b.x + tol);
    } else if (side === 'e') {
      expect(i.x + i.width).toBeGreaterThan(b.x + b.width + tol);
      expect(i.x).toBeLessThan(b.x + b.width - tol);
    } else if (side === 'n') {
      expect(i.y).toBeLessThan(b.y - tol);
      expect(i.y + i.height).toBeGreaterThan(b.y + tol);
    } else {
      expect(i.y + i.height).toBeGreaterThan(b.y + b.height + tol);
      expect(i.y).toBeLessThan(b.y + b.height - tol);
    }
  }
  for (const [quest, side] of [
    ['fh01-xanon-pass', 'w'],
    ['fh06-the-frosted-path', 'e'],
  ] as const)
    test(`play: the entry door of ${quest} on the ${side} border is whole, on the wall, with its arrow outside`, async ({
      page,
    }) => {
      await useBoth(page);
      await page.goto(`/?quest=${quest}&team=dwarf&seed=1&open=in`);
      await dismissStart(page);
      const door = '[data-edge-door="ironEntry"] image[data-themed="edge-door"]';
      await expect(page.locator(door)).toHaveCount(1);
      const i = (await page.locator(door).boundingBox())!;
      const b = (await page.locator('#board').boundingBox())!;
      expectStraddles(i, b, side);
      await expectInsideMap(page, '[data-edge-door] image[data-themed="edge-door"]', '.zoomclip');
      await page.waitForTimeout(900);
      await page.screenshot({ path: `test-results/edge-door-play-${side}.png` });
    });

  test('editor: entry and exit doors on all four borders are whole, on the wall, and clicks still land on the right squares', async ({
    page,
  }) => {
    await useBoth(page);
    await page.goto('/?editor=1');
    await page.getByRole('button', { name: /^New quest/ }).click();
    await page.getByLabel('Title').first().fill('Edge doors');
    await page.getByRole('button', { name: 'Create the quest', exact: true }).click();
    const tool = (name: string) =>
      page
        .locator('.ed-tools, .ed-palette, [data-testid="tool-options"]')
        .getByRole('button', { name: new RegExp(String.raw`^${name}( \d+ of \d+)?$`) });
    const svg = page.locator('#editor-board');
    const pointAt = async (x: number, y: number, fx = 0.5, fy = 0.5) => {
      const box = (await svg.boundingBox())!;
      const k = box.width / (26 * 34 + 4);
      return { x: box.x + ((x + fx) * 34 + 2) * k, y: box.y + ((y + fy) * 34 + 2) * k };
    };
    await tool('Doors').click();
    const place = async (kind: string, x: number, y: number, fx: number, fy: number) => {
      await tool(kind).click();
      const p = await pointAt(x, y, fx, fy);
      await page.mouse.click(p.x, p.y);
    };
    await place('Iron entry', 0, 9, 0.06, 0.5); // west
    await place('Wooden exit', 25, 5, 0.94, 0.5); // east
    await place('Wooden exit', 12, 0, 0.5, 0.06); // north
    await place('Wooden exit', 12, 18, 0.5, 0.94); // south
    const doors = page.locator('[data-edge-door] image[data-themed="edge-door"]');
    await expect(doors).toHaveCount(4);
    const b = (await svg.boundingBox())!;
    const sides = ['ironEntry', 'woodenExit'] as const;
    expect(sides.length).toBe(2);
    const at = async (kind: string, nth: number) =>
      (await page
        .locator(`[data-edge-kind="${kind}"] image[data-themed="edge-door"]`)
        .nth(nth)
        .boundingBox())!;
    expectStraddles(await at('ironEntry', 0), b, 'w');
    expectStraddles(await at('woodenExit', 0), b, 'e');
    expectStraddles(await at('woodenExit', 1), b, 'n');
    expectStraddles(await at('woodenExit', 2), b, 's');
    await expectInsideMap(page, '[data-edge-door] image[data-themed="edge-door"]', '.ed-zoom');
    // the doors sit on the squares that were clicked (the room around the board did not move the squares)
    const west = await at('ironEntry', 0);
    const wp = await pointAt(0, 9, 0, 0.5);
    expect(Math.abs(west.y + west.height / 2 - wp.y)).toBeLessThan(3);
    const north = await at('woodenExit', 1);
    const np = await pointAt(12, 0, 0.5, 0);
    expect(Math.abs(north.x + north.width / 2 - np.x)).toBeLessThan(3);
    // an interior click still reports the interior (hit testing is unchanged by the room)
    await tool('Iron entry').click();
    const mid = await pointAt(5, 5);
    await page.mouse.click(mid.x, mid.y);
    await expect(page.locator('.toast')).toContainText('outer edge');
    await page.screenshot({ path: 'test-results/edge-door-editor.png' });
  });

  test('an edge door in the wall of a rock area is drawn above the tile picture', async ({
    page,
  }) => {
    await useBoth(page);
    await page.goto(FH0);
    await dismissStart(page);
    const above = await page.evaluate(() => {
      const tile = document.querySelector('[data-board-tile="iceCaveEntrance"]')!;
      const door = document.querySelector('[data-edge-door="ironEntry"]')!;
      return !!(tile.compareDocumentPosition(door) & Node.DOCUMENT_POSITION_FOLLOWING);
    });
    expect(above).toBe(true);
    await page.waitForTimeout(900);
    await page.screenshot({ path: 'test-results/edge-door-rock.png' });
  });

  // The owner's own core package (git-ignored, never in the repo): a manual check against the real file,
  // skipped where `reference/` is absent (CI).
  const REAL = [
    resolve('reference/texture-pack/core-ah-2021.sqtextures'),
    resolve('../../../reference/texture-pack/core-ah-2021.sqtextures'),
  ].find((f) => existsSync(f));
  test('the owner core package (core-ah-2021) and the Frozen Horror package work together', async ({
    page,
  }) => {
    test.skip(!REAL, 'reference/texture-pack/core-ah-2021.sqtextures is not here (git-ignored)'); // verify-ok: the owner's local core pack is git-ignored and absent in CI
    const dlg = await openTextures(page);
    await importFiles(dlg, {
      name: 'core-ah-2021.sqtextures',
      mimeType: 'application/zip',
      buffer: readFileSync(REAL!),
    });
    await expect(mark(dlg, 'Frozen Horror')).toHaveAttribute('data-status', 'ok');
    await dlg.locator(FAMILY).getByRole('button', { name: 'AH-2021', exact: true }).click();
    await expect(dlg.getByTestId('applied')).toHaveText(
      'Core: core-ah-2021 · Expansions: Frozen Horror',
    );
    await page.goto(FH0);
    await dismissStart(page);
    await expect(page.locator('[data-themed="board"]').first()).toBeAttached();
    await expect(page.locator('[data-themed="edge-door"]')).toHaveCount(1);
    await page.waitForTimeout(800);
    await page.screenshot({ path: 'test-results/fh-pack-real-core.png' });
  });
});
