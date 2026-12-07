import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { PackSummary } from '../../persist/themes';
import { INCLUDED_PACKS } from './included';
import { manifestFiles, PackManifestSchema, type StoredPack } from './pack';
import { replacementPairs } from './pairs';
import { familyBlocks, familyStatus, packStatus, pictureProblem } from './status';

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
const stored = (
  m: Record<string, unknown>,
  files: Record<string, Uint8Array> = {},
): StoredPack => ({
  manifest: PackManifestSchema.parse({ format: 'sqtextures', version: 1, origin: 'fan', ...m }),
  files: Object.fromEntries(
    Object.entries(files).map(([k, bytes]) => [k, { mime: 'image/png', bytes }]),
  ),
});
const summary = (p: StoredPack): PackSummary => ({
  id: p.manifest.id,
  name: p.manifest.name,
  origin: p.manifest.origin,
  ...(p.manifest.box ? { box: p.manifest.box } : {}),
  ...(p.manifest.family ? { family: p.manifest.family } : {}),
  ...(p.manifest.extends ? { extends: p.manifest.extends } : {}),
  bytes: 0,
});

const core = stored(
  { id: 'core-x', name: 'Core X', family: 'fam-x', floor: ['f.png'] },
  { 'f.png': PNG },
);
const fh = stored(
  {
    id: 'fh-x',
    name: 'FH X',
    box: 'frozen-horror',
    extends: 'core-x',
    family: 'fam-x',
    enemy: { yeti: 'y.png' },
  },
  { 'y.png': PNG },
);
const list = [summary(core), summary(fh)];

describe('the status of a package', () => {
  it('is fine when its pictures are all there and, for an expansion, its core package fits', () => {
    expect(packStatus(list[0]!, core, list)).toEqual({ ok: true });
    expect(packStatus(list[1]!, fh, list)).toEqual({ ok: true });
  });
  it('says why it is not: a picture that did not load, is missing or is not a picture', () => {
    expect(packStatus(list[0]!, undefined, list).reason).toContain('could not be loaded');
    const missing = stored({ id: 'mm', name: 'M', floor: ['f.png'] });
    expect(pictureProblem(missing)).toBe('The picture f.png is missing.');
    const broken = stored(
      { id: 'bb', name: 'B', floor: ['f.png'] },
      { 'f.png': new Uint8Array([1, 2, 3, 4]) },
    );
    expect(pictureProblem(broken)).toBe('The file f.png is not a real picture.');
    expect(packStatus(summary(broken), broken, [summary(broken)]).ok).toBe(false);
  });
  it('an expansion package needs its core package installed, of its family', () => {
    const onlyFh = [summary(fh)];
    expect(packStatus(onlyFh[0]!, fh, onlyFh)).toEqual({
      ok: false,
      reason: 'Needs the core pack core-x. Import it.',
    });
    const otherFamily = stored(
      {
        id: 'fh-y',
        name: 'FH Y',
        box: 'frozen-horror',
        extends: 'core-x',
        family: 'fam-y',
        enemy: { yeti: 'y.png' },
      },
      { 'y.png': PNG },
    );
    expect(packStatus(summary(otherFamily), otherFamily, [...list, summary(otherFamily)])).toEqual({
      ok: false,
      reason: 'Made for the family fam-y, but Core X is of another family.',
    });
    const legacy = { ...summary(fh), extends: undefined };
    expect(packStatus(legacy, fh, list).reason).toBe(
      'This expansion pack names no core pack. Import it again.',
    );
  });
});

describe('the family blocks of the list', () => {
  it('a core package with the expansion packages made for it; the family label is capitals', () => {
    const [b] = familyBlocks(list);
    expect(b?.label).toBe('FAM-X');
    expect(b?.core?.id).toBe('core-x');
    expect(b?.expansions.map((e) => e.id)).toEqual(['fh-x']);
  });
  it('a core package with no family is labeled by its name; expansion packages with no core get a block of their own', () => {
    const plain = summary(stored({ id: 'plain', name: 'My stones' }));
    expect(familyBlocks([plain])[0]?.label).toBe('MY STONES');
    const blocks = familyBlocks([summary(fh)]);
    expect(blocks).toHaveLength(1);
    expect(blocks[0]).toMatchObject({ key: 'missing:core-x', label: 'FAM-X', core: undefined });
  });
  it('the family is red when one package of it is red, and unknown while a package is still checked', () => {
    const [b] = familyBlocks(list);
    const ok = { ok: true } as const;
    const red = { ok: false, reason: 'x' } as const;
    expect(familyStatus(b!, { 'core-x': ok, 'fh-x': ok })).toEqual(ok);
    expect(familyStatus(b!, { 'core-x': ok, 'fh-x': red })).toEqual(red);
    expect(familyStatus(b!, { 'core-x': red, 'fh-x': ok })).toEqual(red);
    expect(familyStatus(b!, { 'core-x': ok })).toBeUndefined();
  });
});

describe('the preview pairs', () => {
  const inc = INCLUDED_PACKS.find((i) => i.manifest.box === 'frozen-horror')!;
  const { pairs, kept } = replacementPairs(inc.manifest);

  it('the Frozen Horror package has one pair per picture, and only things that are not in the core game', () => {
    expect(pairs).toHaveLength(manifestFiles(inc.manifest).length);
    const groups = new Set(pairs.map((p) => p.id.split('.')[0]));
    expect([...groups].sort()).toEqual(['block', 'edgeDoor', 'enemy', 'tile', 'tunnel']);
    // no core furniture, monster or door pair
    expect(pairs.some((p) => /^(furniture|monster|door|trap)\./.test(p.id))).toBe(false);
    const names = pairs.map((p) => p.name);
    expect(names).toContain('Ice Vault 2 x 3');
    expect(names).toContain('Ice Vault 3 x 4');
    expect(names).toContain('Icy river 1 x 8');
    expect(names).toContain('Ice slide 1 x 8');
    expect(names).toContain('Frozen Horror');
    expect(names).toContain('Iron entry door');
  });

  it('every picture of every pair is a real picture file: it exists and has a size', () => {
    for (const p of pairs) {
      const bytes = readFileSync(`public/${inc.folder}${p.file}`);
      expect([...bytes.subarray(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47]); // a png
      const w = new DataView(bytes.buffer, bytes.byteOffset).getUint32(16);
      const h = new DataView(bytes.buffer, bytes.byteOffset).getUint32(20);
      expect(w, p.file).toBeGreaterThan(0);
      expect(h, p.file).toBeGreaterThan(0);
      // the picture is drawn at the footprint it is made for: its shape is close to the footprint
      if (p.id.startsWith('tile.') && p.cells[0] * p.cells[1] > 1)
        expect(Math.abs(w / h / (p.cells[0] / p.cells[1]) - 1), p.id).toBeLessThan(0.2);
    }
  });

  it('what the package leaves out keeps the built-in look', () => {
    expect(kept).toContain('Ice tunnel 4');
    expect(kept).toContain('Ice tunnel 9');
    expect(kept).not.toContain('Ice tunnel 1');
  });

  it('a core package lists what it replaces, and the rest as kept', () => {
    const r = replacementPairs(core.manifest);
    expect(r.pairs.map((p) => p.id)).toEqual(['floor']);
    expect(r.kept).toContain('The board');
    expect(r.kept).toContain('Table 3 x 2');
    expect(r.kept).toContain('Orc');
    expect(r.kept).not.toContain('Floor square');
  });
});

describe('the preview pairs cover every slot of the manifest', () => {
  // A pack with a picture in every slot: each picture must come out as one pair, so a new slot
  // (door.falseDoor, team) with no entry in pairs.ts fails here.
  const everything = stored(
    {
      id: 'all',
      name: 'All',
      board: 'b.png',
      floor: ['f.png'],
      corridor: ['c.png'],
      rock: 'r.png',
      wall: 'w.png',
      door: { closed: 'd1.png', open: 'd2.png', secret: 'd3.png', falseDoor: 'd4.png' },
      block: { single: 'k1.png', double: 'k2.png' },
      trap: { armed: 't0.png', pit: 't1.png' },
      monster: { orc: 'o.png' },
      furniture: { table: { file: 'ta.png' } },
      team: { barbarian: 'h1.png', 'merc:swordsman': 'h2.png', 'npc:abbot': 'h3.png' },
    },
    {},
  );
  const { pairs, kept } = replacementPairs(everything.manifest);

  it('has one pair per picture file', () => {
    expect(pairs).toHaveLength(manifestFiles(everything.manifest).length);
    expect(new Set(pairs.map((p) => p.file))).toEqual(new Set(manifestFiles(everything.manifest)));
  });
  it('lists the false door and the team pictures', () => {
    expect(pairs.map((p) => p.id)).toEqual(
      expect.arrayContaining([
        'door.falseDoor',
        'team.barbarian',
        'team.merc:swordsman',
        'team.npc:abbot',
      ]),
    );
  });
  it('lists the core heroes with no picture as kept', () => {
    expect(kept).toEqual(expect.arrayContaining(['Dwarf', 'Elf', 'Wizard']));
    expect(kept).not.toContain('Barbarian');
    expect(replacementPairs(core.manifest).kept).toContain('Door, false');
  });
});
