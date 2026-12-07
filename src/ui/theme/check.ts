import { HEROES } from '../../engine/data/heroes';
import { FURNITURE_TYPES, MONSTER_TYPES, TRAP_KINDS } from '../../engine/quest/schema';
import { tr } from '../../i18n/translate';
import { manifestFiles, tileEntries, type PackManifest } from './pack';
import { BLOCK_SLOTS, DOOR_SLOTS, TEAM_COIN, TILE_KEYS, TOKEN_SIZE } from './theme';

/**
 * Checks of a texture pack for its author (the pack preview): pictures that are much smaller than they
 * are shown (soft on a tablet, which draws at up to twice the size), a board picture of the wrong
 * shape, and slots the pack leaves empty. Pure code: the sizes of the pictures are given.
 */

export interface PictureSize {
  readonly w: number;
  readonly h: number;
}

export interface PackCheck {
  /** Things to fix or know. */
  readonly warnings: string[];
  /** Slots the pack leaves empty (the built-in drawing is used). */
  readonly missing: string[];
}

/** A square is drawn 34 px wide, and a tablet shows it at up to 2 times that. */
const SQUARE = 34;
const SHARP = 2;
/** A picture this much smaller than what it needs is reported (a little less is fine). */
const TOLERANCE = 0.75;
const BOARD_RATIO = 26 / 19;
/** A furniture picture whose shape is this far from its `cells` (10%) is reported. */
const SHAPE_TOLERANCE = 0.1;

const scaleOf = (slot: unknown): number =>
  typeof slot === 'object' && slot && 'scale' in slot && typeof slot.scale === 'number'
    ? slot.scale
    : 1;
const fileOf = (slot: unknown): string | undefined =>
  typeof slot === 'string'
    ? slot
    : typeof slot === 'object' && slot && 'file' in slot && typeof slot.file === 'string'
      ? slot.file
      : undefined;

/** A png or jpeg bigger than this (in bytes) is reported: the same picture is much smaller as webp. */
export const BIG_PICTURE_BYTES = 300 * 1024;

export function checkPack(
  m: PackManifest,
  sizes: Readonly<Record<string, PictureSize>>,
  /** The size of each picture file in bytes. Without it the size is not checked. */
  bytes: Readonly<Record<string, number>> = {},
): PackCheck {
  const warnings: string[] = [];
  const missing: string[] = [];

  // A picture and the width (in px, normal size) it is shown at.
  const soft = (label: string, slot: unknown, shownWidth: number) => {
    const file = fileOf(slot);
    const size = file ? sizes[file] : undefined;
    if (!file || !size) return;
    const shown = shownWidth * scaleOf(slot);
    const needed = Math.round(shown * SHARP);
    if (Math.max(size.w, size.h) < needed * TOLERANCE)
      warnings.push(
        `${label}: ${size.w} x ${size.h} px, shown about ${Math.round(shown)} px wide. It needs about ${needed} px to stay sharp on a tablet.`,
      );
  };

  // Big png and jpeg files: webp is much smaller and loads faster on a tablet
  for (const file of manifestFiles(m)) {
    const n = bytes[file];
    if (n !== undefined && n > BIG_PICTURE_BYTES && /\.(png|jpe?g)$/i.test(file))
      warnings.push(
        tr(
          'theme.check.bigPicture',
          '{file}: {kb} KB. Saved as webp it would be much smaller and load faster.',
          { file, kb: Math.round(n / 1024) },
        ),
      );
  }

  // The board
  if (!m.board) missing.push('board picture');
  else {
    const size = sizes[m.board];
    if (size) {
      if (Math.abs(size.w / size.h / BOARD_RATIO - 1) > 0.04)
        warnings.push(
          `board: ${size.w} x ${size.h} px is not the shape of the board (26 x 19 squares), so it will look stretched.`,
        );
      const needed = 26 * SQUARE * SHARP;
      if (size.w < needed * TOLERANCE)
        warnings.push(
          `board: ${size.w} px wide. It needs about ${needed} px to stay sharp on a tablet.`,
        );
    }
  }

  // Monsters
  const monsters = m.monster ?? {};
  for (const t of MONSTER_TYPES) {
    if (!monsters[t]) missing.push(`monster ${t}`);
    else soft(`monster ${t}`, monsters[t], TOKEN_SIZE);
  }

  // Furniture: the picture keeps its proportions in its footprint, so a shape unlike its `cells`
  // leaves part of the footprint empty, and a picture with no `cells` is never turned to fit it
  const furniture = m.furniture ?? {};
  for (const t of FURNITURE_TYPES) {
    const f = furniture[t];
    if (!f) {
      missing.push(`furniture ${t}`);
      continue;
    }
    if (f.cells) soft(`furniture ${t}`, f, Math.max(f.cells[0], f.cells[1]) * SQUARE);
    const size = sizes[f.file];
    if (!size || size.h === 0) continue;
    const ratio = size.w / size.h;
    if (f.cells) {
      const [cw, ch] = f.cells;
      if (Math.abs(ratio / (cw / ch) - 1) > SHAPE_TOLERANCE)
        warnings.push(
          tr(
            'theme.check.furnitureNotShapeOfCells',
            'furniture {type}: {w} x {h} px is not the shape of its cells ({cw} x {ch} squares), so it does not fill its squares.',
            { type: t, w: size.w, h: size.h, cw, ch },
          ),
        );
    } else if (!f.corner && Math.abs(ratio - 1) > SHAPE_TOLERANCE)
      // a corner piece (stairs) is turned by its corner, so it needs no cells
      warnings.push(
        tr(
          'theme.check.furnitureNoCellsNotSquare',
          'furniture {type}: {w} x {h} px is not square and has no cells, so it is not turned when a piece stands the other way. Add cells: its size in squares as drawn.',
          { type: t, w: size.w, h: size.h },
        ),
      );
  }

  // Doors, blocks, traps
  for (const k of DOOR_SLOTS) {
    const slot = m.door?.[k];
    if (!slot) missing.push(`door ${k}`);
    else soft(`door ${k}`, slot, SQUARE);
  }
  for (const k of BLOCK_SLOTS) {
    const slot = m.block?.[k];
    if (!slot) missing.push(`block ${k}`);
    else soft(`block ${k}`, slot, k === 'double' ? SQUARE * 2 : SQUARE);
  }
  for (const k of ['armed', ...TRAP_KINDS] as const) {
    const slot = m.trap?.[k];
    if (!slot) missing.push(`trap ${k}`);
    else soft(`trap ${k}`, slot, SQUARE);
  }

  // The team strip: the four core heroes are listed when missing; any other member the pack names is checked
  for (const h of HEROES) {
    const slot = m.team?.[h];
    if (!slot) missing.push(`hero ${h}`);
  }
  for (const [id, slot] of Object.entries(m.team ?? {})) soft(`team ${id}`, slot, TEAM_COIN);

  // Expansion slots: an enemy token is shown like a monster token, an edge door and a tunnel in one square
  for (const [id, slot] of Object.entries(m.enemy ?? {})) soft(`enemy ${id}`, slot, TOKEN_SIZE);
  for (const k of ['ironEntry', 'woodenExit'] as const) {
    const slot = m.edgeDoor?.[k];
    if (slot) soft(`edge door ${k}`, slot, SQUARE);
  }
  for (const [k, slot] of Object.entries(m.tunnel ?? {})) soft(`tunnel design ${k}`, slot, SQUARE);
  for (const k of TILE_KEYS) {
    const v = m.tile?.[k];
    for (const e of v ? tileEntries(v) : [])
      soft(`tile ${k} ${e.cells[0]}x${e.cells[1]}`, e, Math.max(e.cells[0], e.cells[1]) * SQUARE);
  }
  return { warnings, missing };
}
