import { describe, expect, it } from 'vitest';
import { setActiveStrings } from '../../i18n/translate';
import { checkPack } from './check';
import type { PackManifest } from './pack';

const base: PackManifest = { format: 'sqtextures', version: 1, id: 'p', name: 'P', origin: 'fan' };

describe('checkPack, expansion slots', () => {
  it('warns about a small enemy, edge door and tunnel picture, and not about big ones', () => {
    const m: PackManifest = {
      ...base,
      enemy: { yeti: 'y.png', iceGremlin: 'g.png' },
      edgeDoor: { ironEntry: 'i.png' },
      tunnel: { '1': 't.png' },
    };
    const small = checkPack(m, {
      'y.png': { w: 40, h: 40 },
      'g.png': { w: 200, h: 200 },
      'i.png': { w: 50, h: 50 },
      't.png': { w: 50, h: 50 },
    });
    const text = small.warnings.join(' ');
    expect(small.warnings).toHaveLength(3);
    expect(text).toMatch(/enemy yeti: 40 x 40 px, shown about 32 px wide/);
    expect(text).toMatch(/edge door ironEntry: 50 x 50 px/);
    expect(text).toMatch(/tunnel design 1: 50 x 50 px/);
    expect(text).not.toMatch(/iceGremlin/);
  });

  it('warns about a small tile picture by its own cells size', () => {
    const m: PackManifest = {
      ...base,
      tile: {
        iceVault: [
          { file: 'a.png', cells: [2, 3] },
          { file: 'b.png', cells: [3, 4] },
        ],
        scepterRoom: { file: 's.png', cells: [4, 4] },
      },
    };
    // 2x3 is shown 102 px wide: 204 px needed, 153 is just enough; 3x4 needs 272 (204 is just enough)
    const ok = checkPack(m, {
      'a.png': { w: 153, h: 100 },
      'b.png': { w: 204, h: 150 },
      's.png': { w: 272, h: 272 },
    });
    expect(ok.warnings).toEqual([]);
    const bad = checkPack(m, {
      'a.png': { w: 100, h: 100 },
      'b.png': { w: 600, h: 800 },
      's.png': { w: 100, h: 100 },
    });
    expect(bad.warnings).toHaveLength(2);
    expect(bad.warnings[0]).toMatch(/^tile iceVault 2x3: 100 x 100 px, shown about 102 px wide/);
    expect(bad.warnings[1]).toMatch(/^tile scepterRoom 4x4: 100 x 100 px/);
  });
});

describe('checkPack', () => {
  it('lists every slot an empty pack leaves out', () => {
    const r = checkPack(base, {});
    expect(r.warnings).toEqual([]);
    expect(r.missing).toContain('board picture');
    expect(r.missing).toContain('monster orc');
    expect(r.missing).toContain('furniture table');
    expect(r.missing).toContain('door secret');
    expect(r.missing).toContain('block double');
    expect(r.missing).toContain('trap pit');
  });

  it('does not list a slot the pack fills', () => {
    const r = checkPack({ ...base, board: 'b.png', monster: { orc: 'o.png' } }, {});
    expect(r.missing).not.toContain('board picture');
    expect(r.missing).not.toContain('monster orc');
    expect(r.missing).toContain('monster goblin');
  });

  it('warns about a board that is not the shape of the board, or is small', () => {
    const wrong = checkPack({ ...base, board: 'b.png' }, { 'b.png': { w: 2000, h: 2000 } });
    expect(wrong.warnings.join(' ')).toMatch(/not the shape of the board/);
    const small = checkPack({ ...base, board: 'b.png' }, { 'b.png': { w: 520, h: 380 } });
    expect(small.warnings.join(' ')).toMatch(/needs about 1768 px/);
    const good = checkPack({ ...base, board: 'b.png' }, { 'b.png': { w: 2600, h: 1900 } });
    expect(good.warnings).toEqual([]);
  });

  it('warns about a picture much smaller than it is shown, counting the scale', () => {
    const m: PackManifest = {
      ...base,
      monster: { orc: 'o.png', goblin: { file: 'g.png', scale: 2 } },
    };
    // an orc is shown 32 px wide: 64 px are needed, 48 is just enough
    expect(
      checkPack(m, { 'o.png': { w: 48, h: 48 }, 'g.png': { w: 200, h: 200 } }).warnings,
    ).toEqual([]);
    const r = checkPack(m, { 'o.png': { w: 40, h: 40 }, 'g.png': { w: 90, h: 90 } });
    expect(r.warnings).toHaveLength(2);
    expect(r.warnings[1]).toMatch(/monster orc: 40 x 40 px, shown about 32 px wide/);
    // the goblin is scaled to 64 px wide: it needs 128 (a little under, 96 or more, is accepted)
    expect(r.warnings[0]).toMatch(/monster goblin: .*shown about 64 px wide.*about 128 px/);
  });

  it('lists the false door as an empty slot until the pack has it', () => {
    expect(checkPack(base, {}).missing).toContain('door falseDoor');
    const r = checkPack({ ...base, door: { falseDoor: 'x.png' } }, { 'x.png': { w: 68, h: 28 } });
    expect(r.missing).not.toContain('door falseDoor');
    expect(r.warnings).toEqual([]);
    // a false door is shown one square wide, like the other doors
    const small = checkPack(
      { ...base, door: { falseDoor: 'x.png' } },
      { 'x.png': { w: 20, h: 8 } },
    );
    expect(small.warnings).toEqual([expect.stringMatching(/^door falseDoor: 20 x 8 px/)]);
  });

  it('warns when a furniture picture is not the shape of its cells (more than 10% off)', () => {
    const m: PackManifest = { ...base, furniture: { table: { file: 't.png', cells: [3, 2] } } };
    // 3 : 2 is 1.5; 1.6 is 6.7% off, 1.7 is 13.3% off
    expect(checkPack(m, { 't.png': { w: 240, h: 150 } }).warnings).toEqual([]);
    expect(checkPack(m, { 't.png': { w: 255, h: 150 } }).warnings).toEqual([
      'furniture table: 255 x 150 px is not the shape of its cells (3 x 2 squares), so it does not fill its squares.',
    ]);
    // a picture drawn upright with cells [2, 3] that is landscape is off too
    const upright: PackManifest = {
      ...base,
      furniture: { table: { file: 't.png', cells: [2, 3] } },
    };
    expect(checkPack(upright, { 't.png': { w: 300, h: 200 } }).warnings).toHaveLength(1);
    expect(checkPack(upright, { 't.png': { w: 200, h: 300 } }).warnings).toEqual([]);
  });

  it('warns when a furniture picture has no cells and is not square, but still uses it', () => {
    const m: PackManifest = { ...base, furniture: { bookcase: { file: 'b.png' } } };
    const r = checkPack(m, { 'b.png': { w: 204, h: 68 } });
    expect(r.warnings).toEqual([
      'furniture bookcase: 204 x 68 px is not square and has no cells, so it is not turned when a piece stands the other way. Add cells: its size in squares as drawn.',
    ]);
    expect(r.missing).not.toContain('furniture bookcase');
    // square enough (within 10%): no warning
    expect(checkPack(m, { 'b.png': { w: 140, h: 132 } }).warnings).toEqual([]);
    // stairs turn by their corner, so they need no cells
    const stairs: PackManifest = {
      ...base,
      furniture: { stairs: { file: 's.png', corner: 'topLeft' } },
    };
    expect(checkPack(stairs, { 's.png': { w: 204, h: 136 } }).warnings).toEqual([]);
  });

  it('checks furniture against its footprint', () => {
    const m: PackManifest = {
      ...base,
      furniture: { table: { file: 't.png', cells: [3, 2] } },
    };
    // a 3-wide table is shown 102 px wide: it needs about 204 px
    expect(checkPack(m, { 't.png': { w: 160, h: 106 } }).warnings).toEqual([]);
    expect(checkPack(m, { 't.png': { w: 100, h: 66 } }).warnings.join(' ')).toMatch(
      /furniture table/,
    );
  });
});

describe('checkPack, translated texts', () => {
  it('words the furniture shape warnings in the active language', () => {
    setActiveStrings({
      'theme.check.furnitureNotShapeOfCells': 'T1 {type} {w} {h} {cw} {ch}',
      'theme.check.furnitureNoCellsNotSquare': 'T2 {type} {w} {h}',
    });
    try {
      const m: PackManifest = {
        ...base,
        furniture: { table: { file: 't.png', cells: [3, 2] }, bookcase: { file: 'b.png' } },
      };
      expect(
        checkPack(m, { 't.png': { w: 300, h: 300 }, 'b.png': { w: 204, h: 68 } }).warnings,
      ).toEqual(['T1 table 300 300 3 2', 'T2 bookcase 204 68']);
    } finally {
      setActiveStrings({});
    }
  });
});

describe('checkPack, big pictures', () => {
  const m: PackManifest = {
    ...base,
    board: 'b.png',
    monster: { orc: 'o.webp', goblin: 'g.png', zombie: 'z.jpg' },
  };
  const bytes = { 'b.png': 2_000_000, 'o.webp': 900_000, 'g.png': 100_000, 'z.jpg': 400_000 };
  const text = checkPack(m, {}, bytes).warnings.join(' | ');

  it('warns about a png or jpeg over 300 KB and names its size', () => {
    expect(text).toContain('b.png: 1953 KB');
    expect(text).toContain('z.jpg: 391 KB');
  });

  it('does not warn about a webp or a small file, or when sizes are not given', () => {
    expect(text).not.toContain('o.webp');
    expect(text).not.toContain('g.png');
    expect(checkPack(m, {}).warnings).toEqual([]);
  });
});

describe('checkPack, team pictures', () => {
  it('lists the core heroes without a picture and warns about a small picture', () => {
    const m: PackManifest = { ...base, team: { barbarian: 'b.png', 'merc:scout': 's.png' } };
    const c = checkPack(m, { 'b.png': { w: 200, h: 200 }, 's.png': { w: 30, h: 30 } });
    expect(c.missing).toEqual(expect.arrayContaining(['hero dwarf', 'hero elf', 'hero wizard']));
    expect(c.missing).not.toContain('hero barbarian');
    expect(c.warnings.join(' ')).toMatch(/team merc:scout: 30 x 30 px, shown about 30 px wide/);
    expect(c.warnings.join(' ')).not.toMatch(/team barbarian/);
  });
});
