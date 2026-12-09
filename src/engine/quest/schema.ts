/**
 * Quest file schema (Zod). Mirrors `docs/QUEST_FORMAT.md`.
 * Structure only. Checks that need the board (cells inside the board, doors on an edge...)
 * live in `validate.ts`.
 */
import { z } from 'zod';
import { IMAGE_PATTERN, MAX_IMAGE_CHARS } from '../data/enemies';
import { SPELL_TAG_IDS, SPELL_TIMINGS } from '../data/spells';
import { BOARD_TILE_TYPES, ROOM_TILE_TYPES } from '../data/roomTiles';
import { TRAP_KIND_NAMES } from '../data/trapKinds';
import { PROFILES, RULE_KEYS } from '../zargon/weights';

export const SCHEMA_VERSION = 1;
/**
 * Version of the quest file shape (a number a creator can read). A file without it is version 1.
 * `migrateQuest` upgrades older files; a newer file is refused. See QUEST_FORMAT.md.
 */
export const FORMAT_VERSION = 1;

/** Where a library item comes from (decision 76). Core items are official; the rest is fan-made. */
export const ORIGINS = ['official', 'fan-made'] as const;
export type Origin = (typeof ORIGINS)[number];
const origin = z.enum(ORIGINS).optional();
/** The expansion an official item belongs to (empty: the base game). */
const expansion = z.string().min(1).optional();

const nonEmpty = z.string().min(1);
const id = nonEmpty;
const areaId = z.string().regex(/^(C|R\d{2})$/, 'area id must be C or R01..R22');
const roomId = z.string().regex(/^R\d{2}$/, 'room id must be R01..R22');
const cell = z.tuple([z.number().int().min(0), z.number().int().min(0)]);
const cells = z.array(cell).min(1);

export const FURNITURE_TYPES = [
  'stairs',
  'table',
  'sorcerersTable',
  'alchemistsBench',
  'bookcase',
  'cupboard',
  'chest',
  'throne',
  'tomb',
  'rack',
  'weaponsRack',
  'fireplace',
] as const;

export const MONSTER_TYPES = [
  'goblin',
  'orc',
  'abomination',
  'skeleton',
  'zombie',
  'mummy',
  'dreadWarrior',
  'gargoyle',
  'dreadSorcerer',
] as const;

export const TRAP_KINDS = TRAP_KIND_NAMES;

const MonsterType = z.enum(MONSTER_TYPES);
const MonsterState = z.enum(['active', 'dormant', 'stone', 'away', 'passive']);

// ---- geometry

const DoorSchema = z.strictObject({
  id,
  a: cell,
  b: cell,
  /** The door is not on the map until this quest flag is set, even if its squares are seen (Frozen Horror Q5 C). */
  hiddenUntil: nonEmpty.optional(),
  /** The door will not open until this quest flag is set: a try answers "stuck" (Frozen Horror Q9 key door). */
  lockedUntil: nonEmpty.optional(),
});

/**
 * A door in the outer wall of the board (Frozen Horror). `cell` is the board square inside the door,
 * `side` is the board edge it sits on. The heroes start outside an iron entry door and leave through
 * a wooden exit door. The square outside is not stored: the level derives it.
 */
export const EDGE_DOOR_KINDS = ['ironEntry', 'woodenExit'] as const;
const EdgeDoorSchema = z.strictObject({
  id,
  cell,
  side: z.enum(['n', 'e', 's', 'w']),
  kind: z.enum(EDGE_DOOR_KINDS),
});
const BlockSchema = z.strictObject({ id: id.optional(), cells: z.array(cell).min(1).max(2) });

const FurnitureSchema = z.strictObject({
  id,
  type: z.enum(FURNITURE_TYPES),
  cells,
  letter: z.string().min(1).optional(),
  /**
   * Quarter turns clockwise made in the editor (1 to 3; left out for 0). It is drawing only: the
   * squares in `cells` are the real footprint. It lets a piece face a different way (a bookcase
   * turned 180 degrees keeps the same squares), and a texture pack turns its picture with it.
   */
  turn: z.number().int().min(1).max(3).optional(),
});

/** A small picture as a data URL (the editor shrinks it). */
const ImageSchema = z
  .string()
  .max(MAX_IMAGE_CHARS)
  .regex(IMAGE_PATTERN, 'an image is a png, jpeg or webp data URL');

const WeightsSchema = z.partialRecord(z.enum(RULE_KEYS), z.number().int().min(0).max(9));

const StatOverrides = z.strictObject({
  move: z.number().int().min(0).optional(),
  att: z.number().int().min(0).optional(),
  def: z.number().int().min(0).optional(),
  body: z.number().int().min(0).optional(),
  mind: z.number().int().min(0).optional(),
});

/**
 * How a monster behaves (prompts for the players, never enforced: the app does not track
 * positions). `waitsFor`: it does nothing until the condition is true. `goesToward`: who or what
 * it heads for instead of the rule of its type; `marker` needs a `marker` id of the quest.
 */
export const BEHAVIOR_WAITS = ['heroInSight', 'heroInRoom', 'heroAdjacent'] as const;
export const BEHAVIOR_TOWARD = [
  'strongestHero',
  'weakestHero',
  'stayPut',
  'marker',
  'guardMarker',
] as const;
const BehaviorSchema = z
  .strictObject({
    waitsFor: z.enum(BEHAVIOR_WAITS).optional(),
    goesToward: z.enum(BEHAVIOR_TOWARD).optional(),
    marker: id.optional(),
  })
  .refine(
    (b) =>
      (b.goesToward === 'marker' || b.goesToward === 'guardMarker') === (b.marker !== undefined),
    {
      message:
        'goesToward "marker" or "guardMarker" needs a marker id, and a marker id needs one of them',
      path: ['marker'],
    },
  );
export type MonsterBehavior = z.infer<typeof BehaviorSchema>;

const MonsterSchema = z
  .strictObject({
    id,
    type: MonsterType,
    cell: cell.optional(),
    name: nonEmpty.optional(),
    /** An enemy of the quest (`enemyDefs`) that gives defaults: name, stats, abilities, spells, image. */
    enemy: id.optional(),
    /** The letter of its token code when it is not the letter of its type. */
    letter: z.string().min(1).max(2).optional(),
    image: ImageSchema.optional(),
    overrides: StatOverrides.optional(),
    state: MonsterState.optional(),
    spells: z.array(nonEmpty).optional(),
    spellLimit: z.enum(['onePerTurn']).optional(),
    /** Spell id to the place it is offered in (1 = first). A spell not listed is offered at random. */
    spellOrder: z.record(nonEmpty, z.number().int().min(1).max(9)).optional(),
    /** Its own Zargon plan and who it goes for (from its enemy, decision 75). */
    profile: z.enum(PROFILES).optional(),
    weights: WeightsSchema.optional(),
    /** Attacks per turn when it has more than one (Polar Warbear: 2); one target rule is drawn for each (decision 49). */
    attacks: z.number().int().min(1).max(3).optional(),
    /** Squares along a side: 2 is a large monster of 2 x 2 squares (Frozen Horror). The square is its top left corner. */
    size: z.number().int().min(1).max(2).optional(),
    /** Paraphrased special rules of a named monster, shown first on its Zargon order. */
    traits: z.array(nonEmpty).optional(),
    /**
     * The id of each trait, in the same order (decision 118). Only for text keys: with it a trait's
     * key is `traits.<id>`, without it `traits.<position>`. Written by the editor.
     */
    traitIds: z.array(id).optional(),
    /** Story-critical monster (decision 69): drawn with a ring and a star. Not the same as having an ability. */
    special: z.boolean().optional(),
    /** Waits for something, or goes toward someone (decision 71). Prompts only. */
    behavior: BehaviorSchema.optional(),
    /** Reusable abilities by id: the core ones (`stone`, `fireImmune`...) or the quest's `abilityDefs`. */
    abilities: z.array(id).optional(),
    /**
     * The monster is attacked, not fought: it has no wounds and cannot be slain, so its card has no
     * Wound, Heal or Slain. What an attack does is the quest's own: a `manual` note on the monster
     * ("A hero attacked it") with effects (a text, an item, `setMonsterState` away...).
     */
    attackOnly: z.boolean().optional(),
    hidden: z.boolean().optional(),
  })
  .refine((m) => m.hidden === true || m.cell !== undefined, {
    message: 'a monster needs a cell unless it is hidden',
    path: ['cell'],
  })
  .refine(
    (m) =>
      m.traitIds === undefined ||
      (m.traitIds.length === (m.traits?.length ?? 0) &&
        new Set(m.traitIds).size === m.traitIds.length),
    { message: 'traitIds needs one unique id for each trait', path: ['traitIds'] },
  );

/** A reusable monster definition (decision 70). A monster of the quest points at it. */
export const EnemyDefSchema = z
  .strictObject({
    id,
    origin,
    expansion,
    name: nonEmpty,
    /** The core type it starts from (stats, plan, weights). Missing: it is completely its own. */
    base: MonsterType.optional(),
    letter: z.string().min(1).max(2).optional(),
    image: ImageSchema.optional(),
    overrides: StatOverrides.optional(),
    /** Its Zargon plan, and who it goes for with a weight per rule (decision 75). */
    profile: z.enum(PROFILES).optional(),
    weights: WeightsSchema.optional(),
    attacks: z.number().int().min(1).max(3).optional(),
    size: z.number().int().min(1).max(2).optional(),
    abilities: z.array(id).optional(),
    spells: z.array(nonEmpty).optional(),
    traits: z.array(nonEmpty).optional(),
  })
  .refine(
    (e) =>
      e.base !== undefined ||
      (['move', 'att', 'def', 'body', 'mind'] as const).every(
        (k) => e.overrides?.[k] !== undefined,
      ),
    { message: 'an enemy with no base type needs all five stats', path: ['overrides'] },
  );

export const AbilityDefSchema = z.strictObject({
  id,
  origin,
  expansion,
  name: nonEmpty,
  text: nonEmpty,
  kind: z.enum(['ability', 'weakness', 'immunity']).optional(),
});

export const SpellDefSchema = z
  .strictObject({
    id,
    origin,
    expansion,
    name: nonEmpty,
    text: nonEmpty.optional(),
    tags: z.array(z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]*$/)).default([]),
    /** Situations of the spell's own (M7c): an id and a concrete question, usable in `tags`. */
    situations: z
      .array(
        z.strictObject({ id: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]*$/), question: nonEmpty }),
      )
      .optional(),
    question: nonEmpty.optional(),
    warning: nonEmpty.optional(),
    offerWhen: z.enum(['always', 'escapePoint']).optional(),
    timing: z.enum(SPELL_TIMINGS).optional(),
  })
  .superRefine((s, ctx) => {
    const own = new Set<string>();
    for (const [i, x] of (s.situations ?? []).entries()) {
      if ((SPELL_TAG_IDS as readonly string[]).includes(x.id) || own.has(x.id))
        ctx.addIssue({
          code: 'custom',
          message: `situation ${x.id}: the id is a fixed situation or is repeated`,
          path: ['situations', i, 'id'],
        });
      own.add(x.id);
    }
    for (const [i, tg] of s.tags.entries())
      if (!(SPELL_TAG_IDS as readonly string[]).includes(tg) && !own.has(tg))
        ctx.addIssue({
          code: 'custom',
          message: `unknown situation "${tg}"`,
          path: ['tags', i],
        });
  })
  .refine((s) => s.tags.length > 0 || s.question !== undefined, {
    message: 'a spell needs situation tags or a question of its own',
    path: ['tags'],
  });

const TrapSchema = z
  .strictObject({
    id,
    kind: z.enum(TRAP_KINDS),
    cell: cell.optional(),
    furniture: id.optional(),
    effect: z.string().optional(),
    /** An ice slide: its squares from the first (the trap square) to the last, along the arrow. */
    path: z.array(cell).min(2).optional(),
  })
  .refine(
    (t) => {
      if (t.kind === 'scripted') return t.cell === undefined || t.furniture === undefined;
      if (t.kind === 'chest') return t.furniture !== undefined && t.cell === undefined;
      return t.cell !== undefined && t.furniture === undefined;
    },
    { message: 'chest traps use "furniture"; every other trap kind uses "cell"' },
  )
  .refine(
    (t) =>
      t.kind === 'iceSlide'
        ? t.path !== undefined &&
          t.cell !== undefined &&
          t.path[0]![0] === t.cell[0] &&
          t.path[0]![1] === t.cell[1]
        : t.path === undefined,
    {
      message: 'an ice slide needs a path that starts on its square, and only an ice slide has one',
    },
  );

/** A set of squares (decision 68): a place where "a hero enters" can be an event of its own. */
const ZoneSchema = z.strictObject({ id, cells: z.array(cell).min(1) });

const MarkerSchema = z.strictObject({
  id,
  label: nonEmpty,
  cell,
  /** `editor`: an anchor seen only in the editor (decision 66). Old files said `zargon`. */
  visible: z.enum(['editor', 'players']).optional(),
});

// ---- notes

const TriggerSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('questStart') }),
  z.strictObject({ type: z.literal('areaRevealed'), area: areaId }),
  z.strictObject({ type: z.literal('doorOpened'), door: id }),
  z.strictObject({ type: z.literal('areaEntered'), area: areaId }),
  z.strictObject({ type: z.literal('zoneEntered'), zone: id, repeat: z.boolean().optional() }),
  z.strictObject({ type: z.literal('squareEntered'), cell, repeat: z.boolean().optional() }),
  z.strictObject({
    type: z.literal('treasureSearch'),
    area: areaId,
    first: z.boolean().optional(),
  }),
  z.strictObject({ type: z.literal('secretDoorSearch'), area: areaId }),
  z.strictObject({ type: z.literal('trapSprung'), trap: id }),
  z.strictObject({ type: z.literal('trapDisarmed'), trap: id }),
  z.strictObject({
    type: z.literal('monsterKilled'),
    monster: id.optional(),
    monsterType: MonsterType.optional(),
  }),
  z.strictObject({ type: z.literal('allKilled'), monsters: z.array(id).min(1) }),
  /**
   * A monster left the roster without being slain: it escaped (a thief) or was freed (a caged
   * monster). `monster` or `monsterType` and `reason` limit it. An action that sets a monster
   * `away` does not fire it (that action already knows what happened).
   */
  z.strictObject({
    type: z.literal('monsterLeft'),
    monster: id.optional(),
    monsterType: MonsterType.optional(),
    reason: z.enum(['escaped', 'freed']).optional(),
  }),
  z.strictObject({
    type: z.literal('spellCast'),
    monster: id.optional(),
    spell: nonEmpty.optional(),
  }),
  /** The quest is over. Its notes show in the end dialog. `outcome` and `ending` limit it. */
  z.strictObject({
    type: z.literal('questEnds'),
    outcome: z.enum(['stairs', 'fell', 'ending']).optional(),
    ending: id.optional(),
  }),
  z.strictObject({
    type: z.literal('zargonTurn'),
    n: z.number().int().min(1).optional(),
    every: z.number().int().min(1).optional(),
  }),
  /** `hint`: one plain line shown with the button (what to do, or what the players need to know). */
  /** The first time a monster (or a monster of that type) comes into view. */
  z.strictObject({
    type: z.literal('monsterSeen'),
    monster: id.optional(),
    monsterType: MonsterType.optional(),
  }),
  z.strictObject({
    type: z.literal('manual'),
    label: nonEmpty,
    hint: nonEmpty.optional(),
    /** The button can be pressed again and again (for example a magic door). */
    repeat: z.boolean().optional(),
  }),
]);

const ConditionSchema = z.union([
  z.strictObject({ flag: nonEmpty, is: z.boolean() }),
  z.strictObject({ counter: nonEmpty, gte: z.number() }),
  z.strictObject({ monster: id, alive: z.boolean() }),
  z.strictObject({ monstersAliveIn: areaId, is: z.number().int().min(0) }),
  /** The room is revealed, the door is open, the monster was seen (decision 67). */
  z.strictObject({ areaRevealed: areaId }),
  z.strictObject({ doorOpened: id }),
  z.strictObject({ monsterSeen: id }),
  /** Looking from this square is done, or there is nothing left to see from it (needs it seen). */
  z.strictObject({ lookDone: cell }),
  z.strictObject({ firstTime: z.literal(true) }),
]);

/**
 * The id of an effect, a choice option or a monster trait (decision 118). Only for text keys: a
 * list whose items all have a unique id names them by id in a translation key, else by position.
 * Optional; the editor gives one to every new item.
 */
const textId = id.optional();

export type Effect = { id?: string | undefined } & EffectBody;
type EffectBody =
  | { type: 'showText'; text: string; title?: string | undefined }
  | { type: 'revealArea'; area: string }
  | { type: 'revealAll' }
  | { type: 'openAllDoors'; includeSecret?: boolean | undefined }
  | { type: 'placeMonster'; monster: string; cell?: [number, number] | undefined }
  | {
      type: 'setMonsterState';
      monster: string;
      state: 'active' | 'dormant' | 'stone' | 'away' | 'passive';
      turns?: number | undefined;
    }
  | { type: 'addSecretDoor'; door: string }
  | { type: 'removeDoor'; door: string }
  | { type: 'crossMap'; link: string }
  | { type: 'lookFrom'; cell: [number, number] }
  | { type: 'replaceFurnitureWithDoor'; furniture: string; door: string }
  | { type: 'placeBlock'; cells: [number, number][] }
  | { type: 'giveItem'; text: string }
  | { type: 'setFlag'; flag: string; value: boolean }
  | { type: 'addCounter'; counter: string; by: number }
  | { type: 'completeObjective'; objective: string }
  | { type: 'spawnNpc'; npc: string }
  | { type: 'blockSearch' }
  | {
      type: 'promptChoice';
      text: string;
      options: { id?: string | undefined; label: string; effects: Effect[] }[];
    };

const EffectSchema: z.ZodType<Effect> = z.lazy(() =>
  z.discriminatedUnion('type', [
    z.strictObject({
      id: textId,
      type: z.literal('showText'),
      text: nonEmpty,
      title: z.string().optional(),
    }),
    z.strictObject({ id: textId, type: z.literal('revealArea'), area: areaId }),
    z.strictObject({ id: textId, type: z.literal('revealAll') }),
    z.strictObject({
      id: textId,
      type: z.literal('openAllDoors'),
      includeSecret: z.boolean().optional(),
    }),
    z.strictObject({
      id: textId,
      type: z.literal('placeMonster'),
      monster: id,
      cell: cell.optional(),
    }),
    z.strictObject({
      id: textId,
      type: z.literal('setMonsterState'),
      monster: id,
      state: MonsterState,
      turns: z.number().int().min(1).optional(),
    }),
    z.strictObject({ id: textId, type: z.literal('addSecretDoor'), door: id }),
    z.strictObject({ id: textId, type: z.literal('removeDoor'), door: id }),
    z.strictObject({ id: textId, type: z.literal('crossMap'), link: id }),
    z.strictObject({ id: textId, type: z.literal('lookFrom'), cell }),
    z.strictObject({
      id: textId,
      type: z.literal('replaceFurnitureWithDoor'),
      furniture: id,
      door: id,
    }),
    z.strictObject({ id: textId, type: z.literal('placeBlock'), cells }),
    z.strictObject({ id: textId, type: z.literal('giveItem'), text: nonEmpty }),
    z.strictObject({ id: textId, type: z.literal('setFlag'), flag: nonEmpty, value: z.boolean() }),
    z.strictObject({
      id: textId,
      type: z.literal('addCounter'),
      counter: nonEmpty,
      by: z.number(),
    }),
    z.strictObject({ id: textId, type: z.literal('completeObjective'), objective: id }),
    z.strictObject({ id: textId, type: z.literal('spawnNpc'), npc: id }),
    /** Treasure search only (top level of the action): the search is not possible here (decision 111). */
    z.strictObject({ id: textId, type: z.literal('blockSearch') }),
    z.strictObject({
      id: textId,
      type: z.literal('promptChoice'),
      text: nonEmpty,
      options: z
        .array(z.strictObject({ id: textId, label: nonEmpty, effects: z.array(EffectSchema) }))
        .min(1),
    }),
  ]),
);

/** The quest element a note belongs to (decision 67). Derived from the trigger when missing. */
const TargetSchema = z.strictObject({
  kind: z.enum(['door', 'furniture', 'monster', 'trap', 'marker', 'area', 'square', 'zone']),
  id: nonEmpty,
});

/**
 * Decision 111: "searching here is not possible" is an effect (`blockSearch`), no longer a flag
 * of the note. An old note with `blocksSearch: true` gets the effect (last) on load.
 */
function blocksSearchToEffect(raw: unknown): unknown {
  if (typeof raw !== 'object' || raw === null || !('blocksSearch' in raw)) return raw;
  const { blocksSearch, ...rest } = raw as Record<string, unknown>;
  if (blocksSearch !== true) return rest;
  const effects = Array.isArray(rest.effects) ? (rest.effects as unknown[]) : [];
  const has = effects.some((e) => (e as { type?: unknown } | null)?.type === 'blockSearch');
  return has ? rest : { ...rest, effects: [...effects, { type: 'blockSearch' }] };
}

const NoteSchema = z.preprocess(
  blocksSearchToEffect,
  z.strictObject({
    id,
    target: TargetSchema.optional(),
    letter: z.string().min(1).optional(),
    /**
     * Multi-map quests: the map this note belongs to. A note with no `map` is in force on every map
     * (a kill note, the quest start). A note on an area, square or zone must name its map.
     */
    map: id.optional(),
    at: cell.optional(),
    trigger: TriggerSchema,
    when: z.array(ConditionSchema).optional(),
    effects: z.array(EffectSchema),
    consumesTreasure: z.boolean().optional(),
    /** A square or zone note: its mark stays on the map after the note fired (tap shows what was read). */
    keepMark: z.boolean().optional(),
  }),
);

// ---- the rest

const WanderingSchema = z.union([
  /** `count`: how many come at once from a wandering monster trap (1 when missing). */
  z.strictObject({
    monster: MonsterType,
    count: z.number().int().min(1).max(6).optional(),
    /** An enemy of the quest (`enemyDefs`) that this wandering monster is (an Ice Gremlin); `monster` is its carrier type. */
    enemy: id.optional(),
  }),
  z.strictObject({ text: nonEmpty }),
]);

const ObjectiveSchema = z.strictObject({
  id,
  text: nonEmpty,
  done: z
    .union([
      z.strictObject({ monsterKilled: id }),
      z.strictObject({ allKilled: z.array(id).min(1) }),
      /** Every monster the players have seen is slain (and at least one was seen). */
      z.strictObject({ allSeenKilled: z.literal(true) }),
      z.strictObject({ flag: nonEmpty }),
      /** Done when all these conditions hold (checked after every event). `firstTime` is not allowed. */
      z.strictObject({ when: z.array(ConditionSchema).min(1) }),
    ])
    .optional(),
  /** A button in the Quest sheet that completes the objective: for goals the app cannot see. */
  confirm: nonEmpty.optional(),
  /** The confirm button only shows while all these conditions hold. */
  confirmWhen: z.array(ConditionSchema).min(1).optional(),
});

/** The old `bounty` rule was dropped (players track it): quests that still carry it load without it. */
function dropBounty(raw: unknown): unknown {
  if (typeof raw !== 'object' || raw === null || !('bounty' in raw)) return raw;
  const { bounty: _bounty, ...rest } = raw as Record<string, unknown>;
  void _bounty;
  return rest;
}

const RulesSchema = z.preprocess(
  dropBounty,
  z.strictObject({
    fallingBlock: nonEmpty.optional(),
    doorTeleport: z.strictObject({ dice: nonEmpty, squares: nonEmpty }).optional(),
    noEquipmentUntil: id.optional(),
  }),
);

const EndingSchema = z.strictObject({
  id,
  label: nonEmpty,
  text: nonEmpty.optional(),
});

/**
 * The id of the library item a quest copy came from (decision 117), set when the copy got another
 * id in the quest. Missing: the copy's own id is its origin. Never on a library item.
 */
const libraryId = id.optional();

const NpcSchema = z.strictObject({
  id,
  libraryId,
  name: nonEmpty,
  cell,
  defend: z.number().int().min(0),
  body: z.number().int().min(0),
  /** Movement dice (shown only, never tracked). */
  move: z.number().int().min(0).optional(),
  /** Attack dice; 0 means it cannot attack. */
  attack: z.number().int().min(0).optional(),
  text: z.string(),
});

/**
 * Where the heroes begin: in a room (the stairway, or an ice cave entrance tile with `kind`), or
 * outside an iron entry door (`door`, an id of `edgeDoors`). Exactly one of `area` and `door`.
 */
const StartSchema = z
  .strictObject({
    area: roomId.optional(),
    door: id.optional(),
    kind: z.enum(['stairway', 'tile']).optional(),
  })
  .refine((s) => (s.area === undefined) !== (s.door === undefined), {
    message: 'start needs a room (area) or an iron door (door), not both',
  });

/** The fields that draw one map: the quest itself is map 1, `maps` holds the others. */
const boardFields = {
  rock: z
    .strictObject({
      rooms: z.array(roomId).default([]),
      cells: z.array(cell).default([]),
    })
    .default({ rooms: [], cells: [] }),
  doors: z.array(DoorSchema).default([]),
  edgeDoors: z.array(EdgeDoorSchema).default([]),
  /**
   * Room tiles (Frozen Horror, decision 88): a physical tile with a fixed size, over squares. `cells`
   * are its squares and may cover parts of two rooms and corridor squares. `area` is a shortcut for
   * a tile that fills one room (with the rooms merged into it, rock left out). Exactly one of them.
   */
  roomTiles: z
    .array(
      z
        .strictObject({
          type: z.enum(ROOM_TILE_TYPES),
          area: roomId.optional(),
          cells: cells.optional(),
        })
        .refine((t) => (t.area === undefined) !== (t.cells === undefined), {
          message: 'a room tile has exactly one of "area" and "cells"',
        }),
    )
    .default([]),
  /**
   * Tiles drawn on squares: the ice cave entrance, the river, the ledge, slippery ice. (The cage and
   * the `blocks` / `hiddenWhen` fields are gone, decision 94: old files load without them.)
   */
  boardTiles: z
    .array(
      z.strictObject({
        type: z.enum(BOARD_TILE_TYPES),
        cells,
      }),
    )
    .default([]),
  /**
   * Two rooms that are one room in this quest (a tile laid over both: Q10 K). The second room
   * becomes part of the first: the wall between them is gone for sight and reveal.
   */
  areaOverrides: z.array(z.strictObject({ merge: z.tuple([roomId, roomId]) })).default([]),
  secretDoors: z.array(DoorSchema).default([]),
  falseDoors: z.array(DoorSchema).default([]),
  blocks: z.array(BlockSchema).default([]),
  furniture: z.array(FurnitureSchema).default([]),
  monsters: z.array(MonsterSchema).default([]),
  traps: z.array(TrapSchema).default([]),
  markers: z.array(MarkerSchema).default([]),
  /**
   * Ice tunnels (Frozen Horror): two squares with the same `design` (1, 2, 3...) lead to each other.
   * A hero or monster that lands on one comes out at the other, and that ends the move.
   */
  tunnels: z
    .array(
      z.strictObject({
        id,
        design: z.number().int().min(1).max(9),
        a: cell,
        b: cell,
      }),
    )
    .default([]),
  zones: z.array(ZoneSchema).default([]),
};

/** An extra map of a multi-map quest: its own board data, and where the heroes arrive. */
const MapSchema = z.strictObject({
  id,
  name: nonEmpty.optional(),
  start: StartSchema,
  ...boardFields,
});

/** One end of a link: a square of a stairway on a map. The heroes arrive here. */
const LinkEndSchema = z.strictObject({ map: id, cell });
/** Two stairways, on two different maps, that lead to each other (both ways). */
const LinkSchema = z.strictObject({ id, a: LinkEndSchema, b: LinkEndSchema });

export const QuestSchema = z.strictObject({
  schemaVersion: z.literal(SCHEMA_VERSION),
  /** Shape of the file, 1 when left out. `migrateQuest` fills it in on load. */
  formatVersion: z.number().int().min(1).max(FORMAT_VERSION).optional(),
  id: nonEmpty,
  /** 1 to 14 in the core book; a pack may have a quest 0 (an online prelude). */
  number: z.number().int().min(0),
  /** The pack this quest belongs to. Left out: the pack that lists it (quests of this device are in none). */
  pack: z
    .string()
    .regex(/^[a-z0-9][a-z0-9-]*$/)
    .optional(),
  title: nonEmpty,
  intro: z.strictObject({ summary: nonEmpty, userText: z.string().optional() }),
  /** Where the heroes begin (on map 1 in a multi-map quest). */
  start: StartSchema,
  ...boardFields,
  /**
   * Multi-map quests (Frozen Horror Q9 and Q10, decision 45): the board fields above are map 1; here
   * are the extra maps. Ids of doors, monsters, traps, furniture, zones, markers and the letters of
   * notes are unique across all maps.
   */
  maps: z.array(MapSchema).optional(),
  /** The id and name of map 1 (needed when `maps` is present). */
  mapId: id.optional(),
  mapName: nonEmpty.optional(),
  /** Stairways that join two maps. The heroes cross by a `crossMap` note effect. */
  links: z.array(LinkSchema).optional(),
  /** The quest's own abilities, next to the core library (decision 69). */
  abilityDefs: z.array(AbilityDefSchema.extend({ libraryId })).default([]),
  /** The quest's own spells, next to the core ones (decision 70). */
  spellDefs: z.array(SpellDefSchema.safeExtend({ libraryId })).default([]),
  /** The quest's own enemies (decision 70). */
  enemyDefs: z.array(EnemyDefSchema.safeExtend({ libraryId })).default([]),
  notes: z.array(NoteSchema).default([]),
  wandering: WanderingSchema.optional(),
  objectives: z.array(ObjectiveSchema).default([]),
  rewards: z.string().optional(),
  /** Shown on the end screen after every ending (a note the players should read at the end). */
  endText: nonEmpty.optional(),
  /** How the heroes leave when the stairs are not the way ("through the cave"). Words only. */
  leave: nonEmpty.optional(),
  /** A texture pack id the quest looks best with (decision 78). Only a hint: never applied for the player. */
  suggestedPack: nonEmpty.optional(),
  /**
   * The quest's rule for the team (decision 38). Words for warnings only: it never blocks a game.
   * `solo`: one hero. `only`: these heroes (left out: any hero). `grantsAlly`: the id of a pack ally that
   * joins the hero (the wolf Snowdasher).
   */
  team: z
    .strictObject({
      solo: z.boolean().optional(),
      only: z.array(z.enum(['barbarian', 'dwarf', 'elf', 'wizard'])).optional(),
      grantsAlly: id.optional(),
    })
    .optional(),
  /**
   * Flags this quest starts with, taken from the campaign (decision 37). `oneShot` is the value when the
   * quest is played alone: Frozen Horror quest 9 counts the Scepter as destroyed. In a campaign the value
   * is what an earlier quest carried out (`flagsOut`), false if none did.
   */
  flagsIn: z.array(z.strictObject({ flag: id, oneShot: z.boolean() })).optional(),
  /** Flags this quest hands on to the quests after it, in a campaign (decision 37). */
  flagsOut: z.array(id).optional(),
  /** NPC ids that Zargon's monsters ignore: they are left out of the tie list (decision 39). */
  excludeTargets: z.array(id).optional(),
  rules: RulesSchema.default({}),
  npcs: z.array(NpcSchema).default([]),
  /** Extra ways to end the quest (for example an NPC died). Optional, no schema bump needed. */
  endings: z.array(EndingSchema).optional(),
  /**
   * Quests made on this device (decision 110): `draft` is kept out of the lists of quests to play
   * until the creator approves it. Left out means approved: bundled quests and quests saved before
   * the status existed. Never written to an exported file.
   */
  status: z.enum(['draft', 'approved']).optional(),
  /** The id of the bundled quest this quest is a copy of (decision 110). Set by the editor, never in a file. */
  copyOf: nonEmpty.optional(),
});

export type Quest = z.infer<typeof QuestSchema>;
export type QuestInput = z.input<typeof QuestSchema>;
export type Trigger = z.infer<typeof TriggerSchema>;
export type Condition = z.infer<typeof ConditionSchema>;
export type Note = z.infer<typeof NoteSchema>;
export type NoteTarget = z.infer<typeof TargetSchema>;
export type ZoneDef = z.infer<typeof ZoneSchema>;
export type EnemyDef = z.infer<typeof EnemyDefSchema>;

/** A hero for the library (decision 70): a name and a picture. Not used in play yet. */
export const HeroDefSchema = z.strictObject({
  id,
  origin,
  expansion,
  name: nonEmpty,
  image: ImageSchema.optional(),
});
export type HeroDef = z.infer<typeof HeroDefSchema>;

/** A companion for the library: the helper characters of a quest (Sir Ragnar), reusable. */
export const CompanionDefSchema = z.strictObject({
  id,
  origin,
  expansion,
  name: nonEmpty,
  defend: z.number().int().min(0),
  body: z.number().int().min(0),
  text: z.string(),
  image: ImageSchema.optional(),
});
export type CompanionDef = z.infer<typeof CompanionDefSchema>;
export type AbilityDefData = z.infer<typeof AbilityDefSchema>;
export type SpellDefData = z.infer<typeof SpellDefSchema>;
export type DoorDef = z.infer<typeof DoorSchema>;
export type EdgeDoorDef = z.infer<typeof EdgeDoorSchema>;
export type BlockDef = z.infer<typeof BlockSchema>;
export type FurnitureDef = z.infer<typeof FurnitureSchema>;
export type MonsterDef = z.infer<typeof MonsterSchema>;
export type TrapDef = z.infer<typeof TrapSchema>;
export type TunnelDef = Quest['tunnels'][number];
export type MarkerDef = z.infer<typeof MarkerSchema>;
export type MapDef = z.infer<typeof MapSchema>;
export type LinkDef = z.infer<typeof LinkSchema>;
export type EndingDef = z.infer<typeof EndingSchema>;
export type NpcDef = z.infer<typeof NpcSchema>;
export type ObjectiveDef = z.infer<typeof ObjectiveSchema>;
export type QuestRules = z.infer<typeof RulesSchema>;
export type MonsterType = z.infer<typeof MonsterType>;
