/**
 * What the players may see, and what the last event added to it. Pure selectors over the level
 * and the game state, for the UI ("what changed" strip, highlights, spoiler tests).
 *
 * Nothing here reads quest data that is not shown yet: no unseen monsters, no secret or false
 * doors that were not found, no trap kind of an armed trap, no unread note text, no treasure.
 */
import type { Cell } from '../board/board';
import { activeLevel, type CellKey, type Level } from '../board/level';
import type { MonsterType, FurnitureDef } from '../quest/schema';
import type { GameState, PendingChoice } from './state';
import {
  chestsInView,
  dormantFigures,
  journal,
  mapLetters,
  monstersInPlay,
  squareMarkers,
  trapsInView,
  type ChestView,
  type DormantFigure,
  type JournalEntry,
  type MapLetter,
  type MonsterView,
  type SquareMarker,
  type TrapView,
} from './view';
import { pendingChoice } from './noteView';

export interface SeenDoor {
  readonly id: string;
  readonly a: Cell;
  readonly b: Cell;
  readonly open: boolean;
}

/** Everything drawn or listed for the players. Plain data. */
export interface PlayerView {
  /** Squares whose floor is known, sorted. */
  readonly cells: readonly CellKey[];
  /** Doors on the map. The kind is not told: a found secret door looks like any door. */
  readonly doors: readonly SeenDoor[];
  readonly monsters: readonly MonsterView[];
  readonly dormant: readonly DormantFigure[];
  readonly furniture: readonly FurnitureDef[];
  readonly chests: readonly ChestView[];
  /** Armed traps carry no kind. */
  readonly traps: readonly TrapView[];
  /** Block ids that were seen, and squares of blocks that fell. */
  readonly blocks: readonly string[];
  readonly fallenBlocks: readonly CellKey[];
  /** Notes that fired, with their text. */
  readonly notes: readonly JournalEntry[];
  readonly letters: readonly MapLetter[];
  readonly markers: readonly SquareMarker[];
  readonly choice: PendingChoice | undefined;
}

export function playerView(root: Level, state: GameState): PlayerView {
  const level = activeLevel(root, state);
  const doors: SeenDoor[] = [];
  for (const id of state.seenDoors) {
    const d = level.doors.get(id);
    if (d) doors.push({ id, a: d.a, b: d.b, open: state.openDoors.has(id) });
  }
  return {
    cells: [...state.seenCells].sort(),
    doors,
    monsters: monstersInPlay(level, state),
    dormant: dormantFigures(level, state),
    furniture: level.quest.furniture.filter(
      (f) => state.seenFurniture.has(f.id) && !state.removedFurniture.includes(f.id),
    ),
    chests: chestsInView(level, state),
    traps: trapsInView(level, state),
    blocks: [...state.seenBlocks].sort(),
    fallenBlocks: [...state.placedBlocks].sort(),
    notes: journal(level, state),
    letters: mapLetters(level, state),
    markers: squareMarkers(level, state),
    choice: pendingChoice(state),
  };
}

// ---- what changed

export interface MonsterGroup {
  readonly type: MonsterType;
  /** The quest's name for the first of the group. */
  readonly name: string;
  readonly count: number;
  readonly ids: readonly string[];
}

export interface FurnitureGroup {
  readonly type: FurnitureDef['type'];
  readonly count: number;
  readonly ids: readonly string[];
}

/** What became visible between two states. Only things already visible in `next`. */
export interface RevealDiff {
  /** Newly known squares, sorted. */
  readonly cells: readonly CellKey[];
  /** Same as `cells.length`. */
  readonly newSquares: number;
  readonly monsters: readonly MonsterGroup[];
  readonly furniture: readonly FurnitureGroup[];
  /** Newly shown doors (ids). A door that only opened is not new. */
  readonly doors: readonly string[];
  /** Newly shown "?" trap markers (ids). The kind is never listed. */
  readonly traps: readonly string[];
  /** Notes that fired (id, title, texts), all already shown to the players. */
  readonly notes: readonly JournalEntry[];
  /** True when nothing new is visible. */
  readonly empty: boolean;
}

const idsOf = <T extends { id: string }>(list: readonly T[]): Set<string> =>
  new Set(list.map((x) => x.id));

/**
 * What the last event made visible: the difference between `prev` and `next`. Pass the root
 * level; each state is read on the map its heroes are on. Squares of a map the heroes just left
 * count as new when they come back.
 */
export function revealDiff(root: Level, prev: GameState, next: GameState): RevealDiff {
  const before = playerView(root, prev);
  const after = playerView(root, next);
  const sameMap = prev.map === next.map;
  const cellsBefore = sameMap ? new Set(before.cells) : new Set<CellKey>();
  const cells = after.cells.filter((c) => !cellsBefore.has(c));

  const monstersBefore = sameMap ? idsOf(before.monsters) : new Set<string>();
  const groups = new Map<MonsterType, { name: string; ids: string[] }>();
  for (const m of after.monsters) {
    if (monstersBefore.has(m.id) || m.dead) continue;
    const g = groups.get(m.type) ?? { name: m.name, ids: [] };
    g.ids.push(m.id);
    groups.set(m.type, g);
  }
  const monsters: MonsterGroup[] = [...groups].map(([type, g]) => ({
    type,
    name: g.name,
    count: g.ids.length,
    ids: g.ids,
  }));

  const furnBefore = sameMap ? idsOf(before.furniture) : new Set<string>();
  const fg = new Map<FurnitureDef['type'], string[]>();
  for (const f of after.furniture)
    if (!furnBefore.has(f.id)) fg.set(f.type, [...(fg.get(f.type) ?? []), f.id]);
  const furniture: FurnitureGroup[] = [...fg].map(([type, ids]) => ({
    type,
    count: ids.length,
    ids,
  }));

  const doorsBefore = sameMap ? idsOf(before.doors) : new Set<string>();
  const doors = after.doors.filter((d) => !doorsBefore.has(d.id)).map((d) => d.id);

  const trapsBefore = sameMap ? idsOf(before.traps) : new Set<string>();
  const traps = after.traps
    .filter((t) => !trapsBefore.has(t.id) && t.state === 'armed')
    .map((t) => t.id);

  const notesBefore = idsOf(before.notes);
  const notes = after.notes.filter((n) => !notesBefore.has(n.id));

  return {
    cells,
    newSquares: cells.length,
    monsters,
    furniture,
    doors,
    traps,
    notes,
    empty:
      cells.length === 0 &&
      monsters.length === 0 &&
      furniture.length === 0 &&
      doors.length === 0 &&
      traps.length === 0 &&
      notes.length === 0,
  };
}
