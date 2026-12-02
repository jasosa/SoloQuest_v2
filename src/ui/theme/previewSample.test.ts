import { describe, expect, it } from 'vitest';
import { FURNITURE_TYPES, MONSTER_TYPES, TRAP_KINDS } from '../../engine/quest/schema';
import {
  COLS,
  OX,
  OY,
  ROWS,
  SAMPLE_BLOCKS,
  SAMPLE_DOORS,
  sampleItems,
  slotBox,
  U,
} from './previewSample';
import { expansionLayout } from './expansion';
import {
  BLOCK_SLOTS,
  DOOR_SLOTS,
  EDGE_DOOR_SLOTS,
  TILE_KEYS,
  TUNNEL_DESIGNS,
  type Theme,
  type TilePicture,
} from './theme';

/** Every slot of a core pack that has a picture on the board, as `group.key`. */
const CORE_SLOTS = [
  ...FURNITURE_TYPES.map((t) => `furniture.${t}`),
  ...MONSTER_TYPES.map((t) => `monster.${t}`),
  ...['armed', ...TRAP_KINDS].map((k) => `trap.${k}`),
  ...DOOR_SLOTS.map((k) => `door.${k}`),
  ...BLOCK_SLOTS.map((k) => `block.${k}`),
];

describe('pack preview sample', () => {
  it('has a sample of every slot (a new slot fails here until the preview shows it)', () => {
    const shown = new Set(sampleItems().map((it) => it.slot));
    const without = CORE_SLOTS.filter((s) => !shown.has(s));
    expect(without).toEqual([]);
    for (const s of CORE_SLOTS) expect(slotBox(s)).not.toBeNull();
  });

  it('shows the pieces that turn: a piece, a secret door and a double block standing the other way', () => {
    const standing = sampleItems().find((it) => it.id === 's-bookcase-v');
    expect(standing?.box).toMatchObject({ w: U, h: 3 * U });
    expect(SAMPLE_DOORS.filter((d) => d.vertical).map((d) => d.kind)).toEqual(['closed', 'secret']);
    const standingBlock = SAMPLE_BLOCKS.find((b) => b.id === 'b2v');
    expect(standingBlock?.cells.map((c) => c[0])).toEqual([OX + 12, OX + 12]);
    expect(SAMPLE_DOORS.some((d) => d.kind === 'falseDoor')).toBe(true);
  });

  it('keeps every sample inside the sample area, and no two samples on the same square', () => {
    const area = { x: OX * U, y: OY * U, w: COLS * U, h: ROWS * U };
    const items = sampleItems();
    for (const it of items) {
      expect(it.box.x, it.id).toBeGreaterThanOrEqual(area.x);
      expect(it.box.y, it.id).toBeGreaterThanOrEqual(area.y);
      expect(it.box.x + it.box.w, it.id).toBeLessThanOrEqual(area.x + area.w);
      expect(it.box.y + it.box.h, it.id).toBeLessThanOrEqual(area.y + area.h);
    }
    const overlaps: string[] = [];
    items.forEach((a, i) =>
      items.slice(i + 1).forEach((b) => {
        const apart =
          a.box.x + a.box.w <= b.box.x ||
          b.box.x + b.box.w <= a.box.x ||
          a.box.y + a.box.h <= b.box.y ||
          b.box.y + b.box.h <= a.box.y;
        if (!apart) overlaps.push(`${a.id} / ${b.id}`);
      }),
    );
    expect(overlaps).toEqual([]);
  });
});

describe('expansion pack preview sample', () => {
  it('has a sample of every expansion slot a pack fills (enemies, edge doors, tunnels, tiles)', () => {
    const pic = (cells: [number, number]): TilePicture => ({ href: 'x.png', cells });
    const theme: Theme = {
      id: 'x',
      name: 'X',
      box: 'frozen-horror',
      enemy: { yeti: 'y.png', iceGremlin: 'g.png' },
      edgeDoor: Object.fromEntries(EDGE_DOOR_SLOTS.map((k) => [k, 'e.png'])),
      tunnel: Object.fromEntries(TUNNEL_DESIGNS.map((k) => [k, 't.png'])),
      // one tile with two pictures (named with their size), every other tile with one
      tile: Object.fromEntries(
        TILE_KEYS.map((k) => [k, k === 'iceVault' ? [pic([2, 3]), pic([3, 4])] : [pic([2, 2])]]),
      ),
    };
    const slots = [
      'enemy.yeti',
      'enemy.iceGremlin',
      ...EDGE_DOOR_SLOTS.map((k) => `edgeDoor.${k}`),
      ...TUNNEL_DESIGNS.map((k) => `tunnel.${k}`),
      ...TILE_KEYS.flatMap((k) =>
        k === 'iceVault' ? ['tile.iceVault.2x3', 'tile.iceVault.3x4'] : [`tile.${k}`],
      ),
    ];
    const { boxes } = expansionLayout(theme);
    expect(slots.filter((s) => boxes[s] === undefined)).toEqual([]);
  });
});
