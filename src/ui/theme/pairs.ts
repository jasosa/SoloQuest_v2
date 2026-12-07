import frozenHorrorLibrary from '../../content/library/frozen-horror.json';
import { HEROES } from '../../engine/data/heroes';
import { BOARD_TILES, ROOM_TILES } from '../../engine/data/roomTiles';
import { FURNITURE_TYPES, MONSTER_TYPES, TRAP_KINDS } from '../../engine/quest/schema';
import { t } from '../../i18n/t';
import type { PackManifest } from './pack';
import {
  DOOR_SLOTS,
  EDGE_DOOR_SLOTS,
  TILE_KEYS,
  TUNNEL_DESIGNS,
  type EdgeDoorSlot,
  type FurnitureType,
  type TileKey,
  type TrapSlot,
} from './theme';

/**
 * The preview of a package (decision 125): what it replaces. One pair per picture the package has:
 * the element, its size, how the app draws it without a pack (`builtIn`) and the picture that replaces it
 * (`file`). Also the elements it leaves out, which keep the built-in look. Pure.
 */

export type BuiltIn =
  | { kind: 'board' }
  | { kind: 'floor'; corridor: boolean }
  | { kind: 'rock' }
  | { kind: 'wall' }
  | { kind: 'door'; which: 'closed' | 'open' | 'secret' | 'false' }
  | { kind: 'block'; double: boolean }
  | { kind: 'trap'; slot: TrapSlot }
  | { kind: 'monster'; letter: string; ice: boolean }
  | { kind: 'team'; letter: string; style: 'hero' | 'helper' | 'npc' }
  | { kind: 'furniture'; type: FurnitureType }
  | { kind: 'tile'; label: string }
  | { kind: 'tunnel'; design: number }
  | { kind: 'edgeDoor'; door: EdgeDoorSlot };

export interface Pair {
  readonly id: string;
  /** The kind of element, for the group heading. */
  readonly group: string;
  readonly name: string;
  /** Squares as the picture is drawn: width and height. */
  readonly cells: readonly [number, number];
  /** The picture file inside the pack. */
  readonly file: string;
  readonly builtIn: BuiltIn;
}

export interface Pairs {
  readonly pairs: readonly Pair[];
  /** Elements the package does not replace. */
  readonly kept: readonly string[];
}

const words = (key: string) =>
  key.charAt(0).toUpperCase() +
  key
    .replace(/([A-Z])/g, ' $1')
    .slice(1)
    .toLowerCase();

const NAMES: Record<string, string> = {
  dreadWarrior: 'Dread warrior',
  dreadSorcerer: 'Dread sorcerer',
  sorcerersTable: "Sorcerer's table",
  alchemistsBench: "Alchemist's bench",
  weaponsRack: 'Weapons rack',
  fallingBlock: 'Falling block',
};
const nice = (key: string) => NAMES[key] ?? words(key);

/** The footprint of each furniture type in squares, as the quests place it. */
const FURNITURE_CELLS: Record<FurnitureType, readonly [number, number]> = {
  stairs: [2, 2],
  table: [3, 2],
  sorcerersTable: [3, 2],
  alchemistsBench: [3, 2],
  bookcase: [3, 1],
  cupboard: [3, 1],
  chest: [1, 1],
  throne: [1, 1],
  tomb: [3, 2],
  rack: [3, 2],
  weaponsRack: [3, 1],
  fireplace: [3, 1],
};

const MONSTER_LETTER: Record<string, string> = {
  goblin: 'G',
  orc: 'O',
  abomination: 'A',
  skeleton: 'S',
  zombie: 'Z',
  mummy: 'M',
  dreadWarrior: 'D',
  gargoyle: 'R',
  dreadSorcerer: 'V',
};

interface EnemyInfo {
  readonly id: string;
  readonly name: string;
  readonly letter: string;
}
/** The enemies of the Frozen Horror box, from its library. */
const FROZEN_HORROR_ENEMIES: readonly EnemyInfo[] = (
  frozenHorrorLibrary.items as {
    kind: string;
    data: { id: string; name: string; letter?: string };
  }[]
)
  .filter((i) => i.kind === 'enemy')
  .map((i) => ({ id: i.data.id, name: i.data.name, letter: i.data.letter ?? '?' }));

const enemyInfo = (id: string): EnemyInfo =>
  FROZEN_HORROR_ENEMIES.find((e) => e.id === id) ?? { id, name: words(id), letter: '?' };

const isCoreHero = (k: string) => (HEROES as readonly string[]).includes(k);
/** The name of a team member as a pack keys it: `barbarian`, `merc:swordsman`, `npc:abbot`. */
const teamName = (key: string) => {
  const [kind, slug] = key.includes(':') ? key.split(':') : ['', key];
  const name = nice((slug ?? key).replace(/-([a-z])/g, (_, c: string) => c.toUpperCase()));
  return kind && kind !== 'hero' ? `${name} (${kind})` : name;
};
/** How the team strip draws a member without a picture: a coin with a letter. */
const teamCoin = (key: string): BuiltIn => {
  const slug = key.includes(':') ? (key.split(':')[1] ?? key) : key;
  return {
    kind: 'team',
    letter: slug.charAt(0).toUpperCase(),
    style:
      isCoreHero(key) || key.startsWith('hero:')
        ? 'hero'
        : key.startsWith('npc:')
          ? 'npc'
          : 'helper',
  };
};

const size = (w: number, h: number) => `${w} x ${h}`;
const tileName = (key: TileKey) =>
  key === 'iceSlide'
    ? 'Ice slide'
    : key in ROOM_TILES
      ? ROOM_TILES[key as keyof typeof ROOM_TILES].name
      : BOARD_TILES[key as keyof typeof BOARD_TILES].name;

/** Every size a tile comes in (width x height as in the box), for the "keeps the built-in look" list. */
function tileSizes(key: TileKey): [number, number][] {
  if (key === 'iceSlide') return [[1, 8]];
  const def =
    key in ROOM_TILES
      ? ROOM_TILES[key as keyof typeof ROOM_TILES]
      : BOARD_TILES[key as keyof typeof BOARD_TILES];
  return def.footprints.map(([w, h]) => [w, h] as [number, number]);
}

const file = (s: string | { file: string } | undefined) =>
  s === undefined ? undefined : typeof s === 'string' ? s : s.file;

/** What the package replaces, and what it leaves with the built-in look. */
export function replacementPairs(m: PackManifest): Pairs {
  const pairs: Pair[] = [];
  const kept: string[] = [];
  const group = {
    board: t('theme.pairs.board', 'Board'),
    pieces: t('theme.pairs.pieces', 'Floor, walls and rock'),
    doors: t('theme.pairs.doors', 'Doors'),
    blocks: t('theme.pairs.blocks', 'Blocks'),
    traps: t('theme.pairs.traps', 'Traps'),
    monsters: t('theme.pairs.monsters', 'Monsters'),
    furniture: t('theme.pairs.furniture', 'Furniture'),
    enemies: t('theme.pairs.enemies', 'Enemies'),
    team: t('theme.pairs.team', 'Team strip'),
    tiles: t('theme.pairs.tiles', 'Tiles'),
    tunnels: t('theme.pairs.tunnels', 'Ice tunnels'),
    edgeDoors: t('theme.pairs.edgeDoors', 'Doors in the outer wall'),
  };
  const add = (p: Pair) => pairs.push(p);
  /** One element: a pair when the package has its picture, else it is listed as kept. */
  const one = (f: string | undefined, p: Omit<Pair, 'file'>) =>
    f ? add({ ...p, file: f }) : kept.push(p.name);

  const core = m.box === undefined;
  if (core || m.board)
    one(m.board, {
      id: 'board',
      group: group.board,
      name: t('theme.pairs.wholeBoard', 'The board'),
      cells: [26, 19],
      builtIn: { kind: 'board' },
    });
  if (core) {
    const floors = m.floor?.[0];
    const corridors = m.corridor?.[0];
    one(floors, {
      id: 'floor',
      group: group.pieces,
      name: t('theme.pairs.floor', 'Floor square'),
      cells: [1, 1],
      builtIn: { kind: 'floor', corridor: false },
    });
    one(corridors, {
      id: 'corridor',
      group: group.pieces,
      name: t('theme.pairs.corridor', 'Corridor square'),
      cells: [1, 1],
      builtIn: { kind: 'floor', corridor: true },
    });
    one(m.rock, {
      id: 'rock',
      group: group.pieces,
      name: t('theme.pairs.rock', 'Rock'),
      cells: [1, 1],
      builtIn: { kind: 'rock' },
    });
    one(m.wall, {
      id: 'wall',
      group: group.pieces,
      name: t('theme.pairs.wall', 'Wall piece'),
      cells: [1, 1],
      builtIn: { kind: 'wall' },
    });
  } else {
    for (const [k, v, corridor] of [
      ['floor', m.floor?.[0], false],
      ['corridor', m.corridor?.[0], true],
    ] as const)
      if (v)
        add({
          id: k,
          group: group.pieces,
          name: words(k),
          cells: [1, 1],
          file: v,
          builtIn: { kind: 'floor', corridor },
        });
  }
  for (const which of DOOR_SLOTS) {
    const f = file(m.door?.[which]);
    if (core || f)
      one(f, {
        id: `door.${which}`,
        group: group.doors,
        name:
          which === 'falseDoor'
            ? t('theme.pairs.falseDoor', 'Door, false')
            : t('theme.pairs.door', 'Door, {which}', { which }),
        cells: [1, 1],
        builtIn: { kind: 'door', which: which === 'falseDoor' ? 'false' : which },
      });
  }
  for (const k of ['single', 'double'] as const) {
    const f = file(m.block?.[k]);
    if (core || f)
      one(f, {
        id: `block.${k}`,
        group: group.blocks,
        name:
          k === 'single'
            ? t('theme.pairs.blockSingle', 'Block')
            : t('theme.pairs.blockDouble', 'Double block'),
        cells: k === 'single' ? [1, 1] : [2, 1],
        builtIn: { kind: 'block', double: k === 'double' },
      });
  }
  for (const k of ['armed', ...TRAP_KINDS] as const) {
    const f = file(m.trap?.[k]);
    if (core ? true : f !== undefined)
      one(f, {
        id: `trap.${k}`,
        group: group.traps,
        name:
          k === 'armed'
            ? t('theme.pairs.armedTrap', 'Trap, hidden kind')
            : t('theme.pairs.trap', 'Trap: {kind}', { kind: nice(k).toLowerCase() }),
        cells: [1, 1],
        builtIn: { kind: 'trap', slot: k },
      });
  }
  for (const k of MONSTER_TYPES) {
    const f = file(m.monster?.[k]);
    if (core || f)
      one(f, {
        id: `monster.${k}`,
        group: group.monsters,
        name: nice(k),
        cells: [1, 1],
        builtIn: { kind: 'monster', letter: MONSTER_LETTER[k] ?? '?', ice: false },
      });
  }
  for (const k of FURNITURE_TYPES) {
    const f = m.furniture?.[k];
    if (core || f) {
      const cells = f?.cells ?? FURNITURE_CELLS[k];
      one(f?.file, {
        id: `furniture.${k}`,
        group: group.furniture,
        name: `${nice(k)} ${size(...FURNITURE_CELLS[k])}`,
        cells,
        builtIn: { kind: 'furniture', type: k },
      });
    }
  }

  // the team strip (decision 121): the four core heroes are listed, with the built-in coin, until the pack has them
  for (const key of [...HEROES, ...Object.keys(m.team ?? {}).filter((k) => !isCoreHero(k))]) {
    const f = file(m.team?.[key]);
    if (f || (core && isCoreHero(key)))
      one(f, {
        id: `team.${key}`,
        group: group.team,
        name: teamName(key),
        cells: [1, 1],
        builtIn: teamCoin(key),
      });
  }

  // what only an expansion has: enemies, tiles, tunnels, doors in the outer wall
  if (!core) {
    const enemies = m.box === 'frozen-horror' ? FROZEN_HORROR_ENEMIES : [];
    const ids = [...new Set([...enemies.map((e) => e.id), ...Object.keys(m.enemy ?? {})])];
    for (const id of ids) {
      const e = enemyInfo(id);
      one(file(m.enemy?.[id]), {
        id: `enemy.${id}`,
        group: group.enemies,
        name: e.name,
        cells: [1, 1],
        builtIn: { kind: 'monster', letter: e.letter, ice: true },
      });
    }
    for (const key of TILE_KEYS) {
      const given = m.tile?.[key];
      const list = given === undefined ? [] : Array.isArray(given) ? given : [given];
      for (const [i, p] of list.entries())
        add({
          id: `tile.${key}.${i}`,
          group: group.tiles,
          name: `${tileName(key)} ${size(p.cells[0], p.cells[1])}`,
          cells: p.cells,
          file: p.file,
          builtIn: { kind: 'tile', label: tileName(key) },
        });
      if (m.box === 'frozen-horror')
        for (const [w, h] of tileSizes(key))
          if (
            !list.some(
              (p) =>
                (p.cells[0] === w && p.cells[1] === h) || (p.cells[0] === h && p.cells[1] === w),
            )
          )
            kept.push(`${tileName(key)} ${size(w, h)}`);
    }
    for (const d of TUNNEL_DESIGNS) {
      const f = file(m.tunnel?.[d]);
      if (f)
        add({
          id: `tunnel.${d}`,
          group: group.tunnels,
          name: t('theme.pairs.tunnel', 'Ice tunnel {design}', { design: d }),
          cells: [1, 1],
          file: f,
          builtIn: { kind: 'tunnel', design: Number(d) },
        });
      else if (m.box === 'frozen-horror')
        kept.push(t('theme.pairs.tunnel', 'Ice tunnel {design}', { design: d }));
    }
    for (const d of EDGE_DOOR_SLOTS) {
      const f = file(m.edgeDoor?.[d]);
      const name =
        d === 'ironEntry'
          ? t('theme.pairs.ironEntry', 'Iron entry door')
          : t('theme.pairs.woodenExit', 'Wooden exit door');
      if (f)
        add({
          id: `edgeDoor.${d}`,
          group: group.edgeDoors,
          name,
          cells: [1, 1],
          file: f,
          builtIn: { kind: 'edgeDoor', door: d },
        });
      else if (m.box === 'frozen-horror') kept.push(name);
    }
  }
  return { pairs, kept };
}
