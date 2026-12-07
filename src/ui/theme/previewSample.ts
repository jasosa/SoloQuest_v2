import { HEROES } from '../../engine/data/heroes';
import type { FurnitureDef } from '../../engine/quest/schema';
import { MONSTER_TYPES, TRAP_KINDS } from '../../engine/quest/schema';
import type { DoorSlot, TrapSlot } from './theme';

/**
 * The layout of the pack preview sample (pure data, so a test can check that every slot has a sample).
 * The sample is 16 x 11 squares of the real board, columns 1 to 16 and rows 8 to 18; sample (0, 0) is board (1, 8).
 *
 *   row 0   bookcase, cupboard, fireplace (3 x 1), chest, throne
 *   row 2   table, sorcerer's table, alchemist's bench, rack (3 x 2)
 *   row 4   team pictures: the four core heroes, then the other members the pack has (up to 12)
 *   row 5   tomb (3 x 2), weapons rack (3 x 1), a double block standing (col 12), a bookcase standing 1 x 3 (col 15)
 *   row 6   stairs (2 x 2) in the top left corner of a room (board 1, 14)
 *   row 8   on the wall line at the top of row 8: closed, open, secret and false door; doors in a
 *           vertical wall at row 7: closed and secret
 *   row 9   monsters, a single block, a double block
 *   row 10  traps: hidden, then one per kind
 */

/** A square, in px, as on the real board. */
export const U = 34;
export const OX = 1;
export const OY = 8;
export const COLS = 16;
export const ROWS = 11;

const at = (sx: number, sy: number): [number, number] => [sx + OX, sy + OY];

/** A piece of furniture of `w` x `h` squares whose top left square is sample (sx, sy). */
function piece(
  id: string,
  type: FurnitureDef['type'],
  sx: number,
  sy: number,
  w: number,
  h: number,
): FurnitureDef {
  const cells: [number, number][] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) cells.push(at(sx + x, sy + y));
  return { id, type, cells };
}

export const SAMPLE_FURNITURE: readonly FurnitureDef[] = [
  piece('s-bookcase', 'bookcase', 0, 0, 3, 1),
  piece('s-cupboard', 'cupboard', 4, 0, 3, 1),
  piece('s-fireplace', 'fireplace', 8, 0, 3, 1),
  piece('s-chest', 'chest', 12, 0, 1, 1),
  piece('s-throne', 'throne', 14, 0, 1, 1),
  piece('s-table', 'table', 0, 2, 3, 2),
  piece('s-sorc', 'sorcerersTable', 4, 2, 3, 2),
  piece('s-alch', 'alchemistsBench', 8, 2, 3, 2),
  piece('s-rack', 'rack', 12, 2, 3, 2),
  piece('s-tomb', 'tomb', 4, 5, 3, 2),
  piece('s-weapons', 'weaponsRack', 8, 5, 3, 1),
  // a 3 x 1 piece standing the other way: its picture is turned by a quarter turn
  piece('s-bookcase-v', 'bookcase', 15, 5, 1, 3),
  piece('s-stairs', 'stairs', 0, 6, 2, 2), // board (1, 14): the top left corner of the start room of quest 1
];

/** Monster tokens, row 9 from the left. */
export const SAMPLE_MONSTERS = MONSTER_TYPES.map((type, i) => ({ type, cell: at(i, 9) }));

/** Team pictures (the strip above the board), row 4 from the left: the core heroes, then any other member. */
export const SAMPLE_TEAM_CORE = HEROES.map((id, i) => ({ id: id as string, cell: at(i, 4) }));
/** How many more members fit in row 4 after the four heroes. */
const TEAM_EXTRA_MAX = COLS - HEROES.length;

/** The team pictures of the sample: the core heroes and the other keys a pack has (in its order). */
export function teamSample(extra: readonly string[] = []) {
  const others = extra.filter((k) => !(HEROES as readonly string[]).includes(k));
  return [
    ...SAMPLE_TEAM_CORE,
    ...others.slice(0, TEAM_EXTRA_MAX).map((id, i) => ({ id, cell: at(HEROES.length + i, 4) })),
  ];
}

/** Blocks: a single square, two side by side, and two standing one above the other. */
export const SAMPLE_BLOCKS: readonly {
  readonly id: string;
  readonly key: 'single' | 'double';
  readonly cells: readonly [number, number][];
}[] = [
  { id: 'b1', key: 'single', cells: [at(10, 9)] },
  { id: 'b2', key: 'double', cells: [at(12, 9), at(13, 9)] },
  { id: 'b2v', key: 'double', cells: [at(12, 5), at(12, 6)] },
];

export const TRAP_SAMPLES: readonly TrapSlot[] = ['armed', ...TRAP_KINDS];
/** Traps, row 10 from the left. */
export const SAMPLE_TRAPS = TRAP_SAMPLES.map((key, i) => ({ key, cell: at(i, 10) }));

/**
 * Doors on a wall line, in board squares: (ex, ey) is the middle of the edge. A door in a horizontal
 * wall lies on the top edge of row 8; a door in a vertical wall on the left edge of its column.
 */
export const SAMPLE_DOORS: readonly {
  readonly id: string;
  readonly kind: DoorSlot;
  readonly vertical: boolean;
  readonly ex: number;
  readonly ey: number;
}[] = [
  { id: 'd-closed', kind: 'closed', vertical: false, ex: OX + 3.5, ey: OY + 8 },
  { id: 'd-open', kind: 'open', vertical: false, ex: OX + 5.5, ey: OY + 8 },
  { id: 'd-secret', kind: 'secret', vertical: false, ex: OX + 7.5, ey: OY + 8 },
  { id: 'd-false', kind: 'falseDoor', vertical: false, ex: OX + 9.5, ey: OY + 8 },
  { id: 'd-closed-v', kind: 'closed', vertical: true, ex: OX + 11, ey: OY + 7.5 },
  { id: 'd-secret-v', kind: 'secret', vertical: true, ex: OX + 13, ey: OY + 7.5 },
];

/** A box in board px. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

function boxOf(cells: readonly (readonly [number, number])[]): Box {
  const xs = cells.map((c) => c[0]);
  const ys = cells.map((c) => c[1]);
  const x0 = Math.min(...xs);
  const y0 = Math.min(...ys);
  return {
    x: x0 * U,
    y: y0 * U,
    w: (Math.max(...xs) - x0 + 1) * U,
    h: (Math.max(...ys) - y0 + 1) * U,
  };
}

/** The squares around a door: the two squares it joins. */
function doorBox(d: (typeof SAMPLE_DOORS)[number]): Box {
  return d.vertical
    ? { x: (d.ex - 1) * U, y: (d.ey - 0.5) * U, w: 2 * U, h: U }
    : { x: (d.ex - 0.5) * U, y: (d.ey - 1) * U, w: U, h: 2 * U };
}

/** Every sample of the board, with the slot it shows (`group.key`) and where it sits. */
export function sampleItems(
  extraTeam: readonly string[] = [],
): { slot: string; id: string; box: Box }[] {
  return [
    ...SAMPLE_FURNITURE.map((f) => ({
      slot: `furniture.${f.type}`,
      id: f.id,
      box: boxOf(f.cells),
    })),
    ...SAMPLE_MONSTERS.map((m) => ({
      slot: `monster.${m.type}`,
      id: `m-${m.type}`,
      box: boxOf([m.cell]),
    })),
    ...teamSample(extraTeam).map((m) => ({
      slot: `team.${m.id}`,
      id: `team-${m.id}`,
      box: boxOf([m.cell]),
    })),
    ...SAMPLE_BLOCKS.map((b) => ({ slot: `block.${b.key}`, id: b.id, box: boxOf(b.cells) })),
    ...SAMPLE_TRAPS.map((t) => ({ slot: `trap.${t.key}`, id: `t-${t.key}`, box: boxOf([t.cell]) })),
    ...SAMPLE_DOORS.map((d) => ({ slot: `door.${d.kind}`, id: d.id, box: doorBox(d) })),
  ];
}

/** Where the picture of a slot sits in the sample (the first sample of it), or null when it has none. */
export function slotBox(id: string, extraTeam: readonly string[] = []): Box | null {
  return sampleItems(extraTeam).find((it) => it.slot === id)?.box ?? null;
}
