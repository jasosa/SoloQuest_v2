/**
 * Using a library item in a quest (decision 70). The quest keeps its own copy of everything it
 * uses, so a quest file works on any device. Each helper returns the quest with the item added
 * (and what the item needs) and the id the item has in the quest. If the quest already has an
 * item with that id and the same content it is reused; if the id is taken by something else the
 * copy gets a free id and remembers the library id in `libraryId` (decision 117). Pure.
 */
import { tr } from '../../i18n/translate';
import { CORE_ABILITIES } from '../data/abilities';
import { CORE_SPELLS } from '../data/spells';
import type { AbilityDefData, CompanionDef, EnemyDef, Quest, SpellDefData } from '../quest/schema';
import { addNpc, updateNpc } from './meta';
import { addMonster, updateMonster, type Cell } from './ops';
import { fail, newIssues, ok, type EditResult } from './result';

function freeId(taken: readonly string[], want: string): string {
  if (!taken.includes(want)) return want;
  for (let n = 2; ; n++) if (!taken.includes(`${want}-${n}`)) return `${want}-${n}`;
}

/** A quest copy: its own id, and the library id when that is another one (decision 117). */
interface Copy {
  readonly id: string;
  readonly libraryId?: string | undefined;
}

/**
 * The library item a quest copy came from: its `libraryId`, else its own id (a copy under the
 * library's id, and every copy made before `libraryId` existed).
 */
export const originOf = (x: Copy): string => x.libraryId ?? x.id;

/** The copies in a list that came from a library item (only `copyId` when it is given). */
function copiesOf<T extends Copy>(list: readonly T[], libId: string, copyId?: string): T[] {
  return list.filter((x) => originOf(x) === libId && (copyId === undefined || x.id === copyId));
}

/** A library item without the `core` flag that only Core items in the library carry. */
function plain<T extends object>(def: T): T {
  if (!('core' in def)) return def;
  const { core: _core, ...rest } = def as T & { core?: unknown };
  void _core;
  return rest as T;
}

/** The library item as the quest keeps it under `id`: with its origin when the ids differ. */
function asCopy<T extends { id: string }>(def: T, id: string): T & { libraryId?: string } {
  const p = plain(def);
  return id === def.id ? { ...p, id } : { ...p, id, libraryId: def.id };
}

/** JSON with sorted keys and no undefined values, to compare content whatever the key order. */
function canon(v: unknown): string {
  return JSON.stringify(v, (_k, x: unknown) =>
    x && typeof x === 'object' && !Array.isArray(x)
      ? Object.fromEntries(
          Object.entries(x as Record<string, unknown>)
            .filter(([, y]) => y !== undefined)
            .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
        )
      : x,
  );
}

/** The content of an item for a comparison: no ids, no `core` flag, defaults filled in. */
function contentKey(x: object, defaults: Record<string, unknown> = {}): string {
  const {
    id: _id,
    libraryId: _lib,
    core: _core,
    ...rest
  } = x as Record<string, unknown> & { id?: unknown; libraryId?: unknown; core?: unknown };
  void _id;
  void _lib;
  void _core;
  const given = Object.fromEntries(Object.entries(rest).filter(([, y]) => y !== undefined));
  return canon({ ...defaults, ...given });
}

const abilityKey = (x: object) => contentKey(x, { kind: 'ability' });
const spellKey = (x: object) => contentKey(x, { tags: [], offerWhen: 'always', timing: 'either' });

/** True when a library ability has the id of a core one but other content (a core item that was changed). */
export function abilityChanged(def: AbilityDefData): boolean {
  const core = CORE_ABILITIES.find((a) => a.id === def.id);
  return (
    core !== undefined &&
    (core.name !== def.name || core.text !== def.text || core.kind !== (def.kind ?? 'ability'))
  );
}

/** The same for a spell. */
export function spellChanged(def: SpellDefData): boolean {
  const core = CORE_SPELLS.find((s) => s.id === def.id);
  if (!core) return false;
  const { core: _flag, ...rest } = core;
  void _flag;
  const norm = (x: Record<string, unknown>) =>
    JSON.stringify({
      name: x.name,
      text: x.text ?? null,
      tags: x.tags ?? [],
      situations: x.situations ?? [],
      question: x.question ?? null,
      warning: x.warning ?? null,
      offerWhen: x.offerWhen ?? 'always',
      timing: x.timing ?? 'either',
    });
  return norm(rest) !== norm(def as unknown as Record<string, unknown>);
}

/**
 * Bring a library companion into the quest as a character, on a square the author picks. The
 * character keeps the companion's id when it is free, else a new id (the quest keeps its own copy).
 */
export function addNpcFromCompanion(q: Quest, def: CompanionDef, cell: Cell): EditResult {
  const free = !q.npcs.some((n) => n.id === def.id) && /^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(def.id);
  const r = addNpc(q, {
    name: def.name,
    cell: [cell[0], cell[1]],
    defend: def.defend,
    body: def.body,
    text: def.text,
    ...(free ? { id: def.id } : {}),
  });
  if (!r.ok || free) return r;
  // a new id: the character remembers the companion it came from
  const npcs = r.quest.npcs.map((n, i) =>
    i === r.quest.npcs.length - 1 ? { ...n, libraryId: def.id } : n,
  );
  return ok({ ...r.quest, npcs }, r.warnings);
}

export interface Added {
  readonly quest: Quest;
  /** The id the item has in the quest. */
  readonly id: string;
}

export function takeLibraryAbility(q: Quest, def: AbilityDefData): Added {
  if (CORE_ABILITIES.some((a) => a.id === def.id) && !abilityChanged(def))
    return { quest: q, id: def.id };
  // a copy of this item with the same content is reused, whatever its id in the quest
  const own = copiesOf(q.abilityDefs, def.id).find((a) => abilityKey(a) === abilityKey(def));
  if (own) return { quest: q, id: own.id };
  const taken = [...CORE_ABILITIES.map((a) => a.id), ...q.abilityDefs.map((a) => a.id)];
  const id = freeId(taken, def.id);
  return { quest: { ...q, abilityDefs: [...q.abilityDefs, asCopy(def, id)] }, id };
}

export function takeLibrarySpell(q: Quest, def: SpellDefData): Added {
  if (CORE_SPELLS.some((s) => s.id === def.id) && !spellChanged(def))
    return { quest: q, id: def.id };
  const own = copiesOf(q.spellDefs, def.id).find((s) => spellKey(s) === spellKey(def));
  if (own) return { quest: q, id: own.id };
  const taken = [...CORE_SPELLS.map((s) => s.id), ...q.spellDefs.map((s) => s.id)];
  const id = freeId(taken, def.id);
  return { quest: { ...q, spellDefs: [...q.spellDefs, asCopy(def, id)] }, id };
}

/** What the library knows, to find the abilities and spells an enemy lists. */
export interface LibraryContent {
  readonly abilities: readonly AbilityDefData[];
  readonly spells: readonly SpellDefData[];
}

/**
 * The enemy as the quest would copy it (id still the library's), with the abilities and spells it
 * lists taken into the quest first, under the ids they get there.
 */
function enemyCopy(q: Quest, def: EnemyDef, lib: LibraryContent): { quest: Quest; copy: EnemyDef } {
  let quest = q;
  const abilities: string[] = [];
  for (const id of def.abilities ?? []) {
    const item = lib.abilities.find((a) => a.id === id);
    if (item) {
      const r = takeLibraryAbility(quest, item);
      quest = r.quest;
      abilities.push(r.id);
    } else if (CORE_ABILITIES.some((a) => a.id === id)) abilities.push(id);
  }
  const spells: string[] = [];
  for (const id of def.spells ?? []) {
    const item = lib.spells.find((s) => s.id === id);
    if (item) {
      const r = takeLibrarySpell(quest, item);
      quest = r.quest;
      spells.push(r.id);
    } else if (CORE_SPELLS.some((s) => s.id === id)) spells.push(id);
  }
  const { abilities: _a, spells: _s, ...rest } = plain(def);
  void _a;
  void _s;
  const copy: EnemyDef = {
    ...rest,
    ...(abilities.length ? { abilities } : {}),
    ...(spells.length ? { spells } : {}),
  };
  return { quest, copy };
}

/**
 * Copy an enemy into the quest with the abilities and spells it lists that are not core. An ability
 * or spell the library does not have is dropped from the copy (the quest could not know it).
 */
export function takeLibraryEnemy(q: Quest, def: EnemyDef, lib: LibraryContent): Added {
  const { quest, copy } = enemyCopy(q, def, lib);
  const own = copiesOf(quest.enemyDefs, def.id).find((e) => contentKey(e) === contentKey(copy));
  if (own) return { quest, id: own.id };
  const id = freeId(
    quest.enemyDefs.map((e) => e.id),
    def.id,
  );
  return { quest: { ...quest, enemyDefs: [...quest.enemyDefs, asCopy(copy, id)] }, id };
}

/** Give a monster an ability from the library (a copy goes into the quest if it is not core). */
export function addLibraryAbilityToMonster(
  q: Quest,
  monsterId: string,
  def: AbilityDefData,
): EditResult {
  const m = q.monsters.find((x) => x.id === monsterId);
  if (!m)
    return fail(
      tr('editor.library.thereIsNoMonster', 'There is no monster {monsterId}.', { monsterId }),
    );
  const t = takeLibraryAbility(q, def);
  const mine = m.abilities ?? [];
  if (mine.includes(t.id))
    return fail(
      tr(
        'editor.library.thatMonsterAlreadyHasThatAbility',
        'That monster already has that ability.',
      ),
    );
  return updateMonster(t.quest, monsterId, { abilities: [...mine, t.id] });
}

/** Give a monster a spell from the library (a copy goes into the quest if it is not core). */
export function addLibrarySpellToMonster(
  q: Quest,
  monsterId: string,
  def: SpellDefData,
): EditResult {
  const m = q.monsters.find((x) => x.id === monsterId);
  if (!m)
    return fail(
      tr('editor.library.thereIsNoMonster', 'There is no monster {monsterId}.', { monsterId }),
    );
  const t = takeLibrarySpell(q, def);
  return updateMonster(t.quest, monsterId, { spells: [...(m.spells ?? []), t.id] });
}

/**
 * The quest with its copy of this enemy replaced by the library's version, or undefined when the
 * quest has no copy or the copy is already the same ("Update in all quests").
 */
export function refreshEnemyInQuest(
  q: Quest,
  def: EnemyDef,
  lib: LibraryContent,
): Quest | undefined {
  if (!enemyDiffersFromLibrary(q, def)) return undefined;
  const r = updateEnemyFromLibrary(q, def, lib);
  return r.ok ? r.quest : undefined;
}

/**
 * Keep a core ability or spell in a quest that uses it, before the item leaves Core (decision 76):
 * a copy goes into the quest's own definitions under the same id (without the `core` flag), so the
 * quest still works.
 * The same quest comes back when it does not use the item or already has it.
 */
export function keepCoreItemInQuest(
  q: Quest,
  kind: 'ability' | 'spell',
  def: AbilityDefData | SpellDefData,
): Quest {
  const used =
    kind === 'ability'
      ? q.monsters.some((m) => (m.abilities ?? []).includes(def.id)) ||
        q.enemyDefs.some((e) => (e.abilities ?? []).includes(def.id))
      : q.monsters.some((m) => (m.spells ?? []).includes(def.id)) ||
        q.enemyDefs.some((e) => (e.spells ?? []).includes(def.id));
  if (!used) return q;
  if (kind === 'ability') {
    if (q.abilityDefs.some((a) => a.id === def.id)) return q;
    return { ...q, abilityDefs: [...q.abilityDefs, plain(def as AbilityDefData)] };
  }
  if (q.spellDefs.some((s) => s.id === def.id)) return q;
  return { ...q, spellDefs: [...q.spellDefs, plain(def as SpellDefData)] };
}

/**
 * Take an enemy out of the quest. Its monsters either stay as plain monsters of the type they
 * carry (they lose the enemy's name, stats, plan and picture), or go with it (`withMonsters`).
 */
export function removeEnemy(
  q: Quest,
  id: string,
  opts: { withMonsters?: boolean } = {},
): EditResult {
  if (!q.enemyDefs.some((e) => e.id === id))
    return fail(tr('editor.library.theQuestHasNoEnemy', 'The quest has no enemy {id}.', { id }));
  const monsters = opts.withMonsters
    ? q.monsters.filter((m) => m.enemy !== id)
    : q.monsters.map((m) => {
        if (m.enemy !== id) return m;
        const { enemy: _gone, ...rest } = m;
        void _gone;
        return rest;
      });
  const quest = { ...q, enemyDefs: q.enemyDefs.filter((e) => e.id !== id), monsters };
  return ok(quest, newIssues(q, quest));
}

/**
 * The core type a monster of this enemy carries in the quest file. An enemy with no base type is
 * completely its own: it carries the goblin type, but its own stats, plan and weights win.
 */
export const carrierType = (def: Pick<EnemyDef, 'base'>) => def.base ?? 'goblin';

/*
 * Refresh quest copies from the library (decision 76). A copy belongs to a library item by its
 * origin (`originOf`): its `libraryId`, else its own id (decision 117). A quest can hold more than
 * one copy of an item (an older one, and a newer one under a free id); without `copyId` every copy
 * is compared and refreshed, with it only that copy. A refresh keeps each copy's id and
 * `libraryId`. The Library-only `core` flag is never compared or copied.
 */

/** Ability and spell ids of an enemy copy, as the library ids they came from. */
function enemyKey(q: Quest, e: EnemyDef): string {
  const back = (ids: readonly string[] | undefined, list: readonly Copy[]) => {
    const out = (ids ?? []).map((i) => {
      const own = list.find((x) => x.id === i);
      return own ? originOf(own) : i;
    });
    return out.length ? out : undefined;
  };
  return contentKey({
    ...e,
    abilities: back(e.abilities, q.abilityDefs),
    spells: back(e.spells, q.spellDefs),
  });
}

/** A copy of an enemy in the quest is older than, or different from, the library's version. */
export function enemyDiffersFromLibrary(q: Quest, def: EnemyDef, copyId?: string): boolean {
  const lib = contentKey({
    ...def,
    abilities: def.abilities?.length ? def.abilities : undefined,
    spells: def.spells?.length ? def.spells : undefined,
  });
  return copiesOf(q.enemyDefs, def.id, copyId).some((e) => enemyKey(q, e) !== lib);
}

/**
 * Replace the quest's copies of an enemy with the library's version (stats, abilities, spells,
 * letter, picture), each in its place and under its id. Monsters that use the enemy keep it and
 * show the new values at once.
 */
export function updateEnemyFromLibrary(
  q: Quest,
  def: EnemyDef,
  lib: LibraryContent,
  copyId?: string,
): EditResult {
  const mine = copiesOf(q.enemyDefs, def.id, copyId);
  if (mine.length === 0)
    return fail(
      tr('editor.library.theQuestHasNoEnemy', 'The quest has no enemy {id}.', {
        id: copyId ?? def.id,
      }),
    );
  const t = enemyCopy(q, def, lib);
  const quest = {
    ...t.quest,
    enemyDefs: t.quest.enemyDefs.map((e) => (mine.includes(e) ? asCopy(t.copy, e.id) : e)),
  };
  return ok(quest, newIssues(q, quest));
}

/** A copy of an ability in the quest differs from the library's version. */
export function abilityDiffersFromLibrary(q: Quest, def: AbilityDefData, copyId?: string): boolean {
  return copiesOf(q.abilityDefs, def.id, copyId).some((a) => abilityKey(a) !== abilityKey(def));
}

/** Replace the quest's copies of an ability with the library's version, in the same place. */
export function updateAbilityFromLibrary(
  q: Quest,
  def: AbilityDefData,
  copyId?: string,
): EditResult {
  const mine = copiesOf(q.abilityDefs, def.id, copyId);
  if (mine.length === 0)
    return fail(
      tr('editor.library.theQuestHasNoAbility', 'The quest has no ability {id}.', {
        id: copyId ?? def.id,
      }),
    );
  const quest = {
    ...q,
    abilityDefs: q.abilityDefs.map((a) => (mine.includes(a) ? asCopy(def, a.id) : a)),
  };
  return ok(quest, newIssues(q, quest));
}

/** The updated quest, or undefined when the quest has no copy or it is already the same. */
export function refreshAbilityInQuest(q: Quest, def: AbilityDefData): Quest | undefined {
  if (!abilityDiffersFromLibrary(q, def)) return undefined;
  const r = updateAbilityFromLibrary(q, def);
  return r.ok ? r.quest : undefined;
}

/** A copy of a spell in the quest differs from the library's version. */
export function spellDiffersFromLibrary(q: Quest, def: SpellDefData, copyId?: string): boolean {
  return copiesOf(q.spellDefs, def.id, copyId).some((s) => spellKey(s) !== spellKey(def));
}

/** Replace the quest's copies of a spell with the library's version, in the same place. */
export function updateSpellFromLibrary(q: Quest, def: SpellDefData, copyId?: string): EditResult {
  const mine = copiesOf(q.spellDefs, def.id, copyId);
  if (mine.length === 0)
    return fail(
      tr('editor.library.theQuestHasNoSpell', 'The quest has no spell {id}.', {
        id: copyId ?? def.id,
      }),
    );
  const quest = {
    ...q,
    spellDefs: q.spellDefs.map((s) => (mine.includes(s) ? asCopy(def, s.id) : s)),
  };
  return ok(quest, newIssues(q, quest));
}

/** The updated quest, or undefined when the quest has no copy or it is already the same. */
export function refreshSpellInQuest(q: Quest, def: SpellDefData): Quest | undefined {
  if (!spellDiffersFromLibrary(q, def)) return undefined;
  const r = updateSpellFromLibrary(q, def);
  return r.ok ? r.quest : undefined;
}

const companionDiffers = (n: Quest['npcs'][number], def: CompanionDef) =>
  n.name !== def.name || n.defend !== def.defend || n.body !== def.body || n.text !== def.text;

/**
 * A character of the quest that came from the companion differs from it in name, Defend, Body or
 * text. Its square, Move and Attack are the quest's own and are not compared.
 */
export function companionDiffersFromLibrary(q: Quest, def: CompanionDef, copyId?: string): boolean {
  return copiesOf(q.npcs, def.id, copyId).some((n) => companionDiffers(n, def));
}

/**
 * Set the quest's characters that came from the companion from it: name, Defend, Body and text.
 * Their id, square, Move and Attack stay.
 */
export function updateNpcFromCompanion(q: Quest, def: CompanionDef, copyId?: string): EditResult {
  const mine = copiesOf(q.npcs, def.id, copyId);
  if (mine.length === 0)
    return fail(
      tr('editor.library.theQuestHasNoCharacter', 'The quest has no character {id}.', {
        id: copyId ?? def.id,
      }),
    );
  let quest = q;
  for (const n of mine) {
    const r = updateNpc(quest, n.id, {
      name: def.name,
      defend: def.defend,
      body: def.body,
      text: def.text,
    });
    if (!r.ok) return r;
    quest = r.quest;
  }
  return ok(quest, newIssues(q, quest));
}

/** The updated quest, or undefined when the quest has no such character or it is already the same. */
export function refreshCompanionInQuest(q: Quest, def: CompanionDef): Quest | undefined {
  if (!companionDiffersFromLibrary(q, def)) return undefined;
  const r = updateNpcFromCompanion(q, def);
  return r.ok ? r.quest : undefined;
}

/**
 * Put a monster of a custom enemy on the map. A library enemy is copied into the quest first
 * (`fromLibrary`); an enemy the quest already has is used as it is. The monster takes the type the
 * enemy behaves like, and the enemy gives its name, stats, abilities and spells.
 */
export function addMonsterOfEnemy(
  q: Quest,
  def: EnemyDef,
  cell: Cell | null,
  opts: { fromLibrary: boolean; lib: LibraryContent; hidden?: boolean },
): EditResult {
  const t = opts.fromLibrary ? takeLibraryEnemy(q, def, opts.lib) : { quest: q, id: def.id };
  const made = addMonster(t.quest, carrierType(def), cell, opts.hidden ? { hidden: true } : {});
  if (!made.ok) return made;
  const id = made.quest.monsters.at(-1)?.id;
  if (!id)
    return fail(tr('editor.library.theMonsterCouldNotBeAdded', 'The monster could not be added.'));
  return updateMonster(made.quest, id, { enemy: t.id });
}

/**
 * Make a monster an enemy from the library: the enemy is copied into the quest and the monster
 * takes its type (the enemy's base). Its own name and stat overrides stay as they are.
 */
export function setMonsterEnemyFromLibrary(
  q: Quest,
  monsterId: string,
  def: EnemyDef,
  lib: LibraryContent,
): EditResult {
  if (!q.monsters.some((x) => x.id === monsterId))
    return fail(
      tr('editor.library.thereIsNoMonster', 'There is no monster {monsterId}.', { monsterId }),
    );
  const t = takeLibraryEnemy(q, def, lib);
  return updateMonster(t.quest, monsterId, { type: carrierType(def), enemy: t.id });
}
