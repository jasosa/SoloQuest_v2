import { describe, expect, it } from 'vitest';
import { questStrings } from '../../i18n/questText';
import { CORE_SPELLS } from '../data/spells';
import { AbilityDefSchema, QuestSchema, type Quest } from '../quest/schema';
import { parseQuest } from '../quest/loader';
import { exportQuest } from './io';
import { addNpc, updateSpell } from './meta';
import { emptyQuest, addMonster, updateMonster } from './ops';
import {
  abilityDiffersFromLibrary,
  addNpcFromCompanion,
  companionDiffersFromLibrary,
  enemyDiffersFromLibrary,
  keepCoreItemInQuest,
  originOf,
  refreshAbilityInQuest,
  refreshCompanionInQuest,
  refreshEnemyInQuest,
  refreshSpellInQuest,
  spellDiffersFromLibrary,
  takeLibraryAbility,
  takeLibraryEnemy,
  takeLibrarySpell,
  updateAbilityFromLibrary,
  updateEnemyFromLibrary,
  updateNpcFromCompanion,
  updateSpellFromLibrary,
} from './library';

function deepFreeze<T>(o: T): T {
  if (o && typeof o === 'object') {
    Object.freeze(o);
    for (const v of Object.values(o)) deepFreeze(v);
  }
  return o;
}
const empty = () => emptyQuest({ id: 'user-t', number: 1, title: 'T' });

describe('refresh an ability copy', () => {
  const v1 = { id: 'bog', name: 'Bog skin', text: 'Mud spells fail.' };
  const v2 = { ...v1, text: 'Mud spells fail. It slows heroes.' };
  const withCopy = () => deepFreeze(takeLibraryAbility(empty(), v1).quest);

  it('offers nothing when the copy is the same, or the quest has none', () => {
    expect(abilityDiffersFromLibrary(withCopy(), v1)).toBe(false);
    expect(refreshAbilityInQuest(withCopy(), v1)).toBeUndefined();
    expect(abilityDiffersFromLibrary(empty(), v2)).toBe(false);
    expect(refreshAbilityInQuest(empty(), v2)).toBeUndefined();
    expect(updateAbilityFromLibrary(empty(), v2).ok).toBe(false);
  });
  it('replaces the copy in place when the library changed, and not the input quest', () => {
    const other = { id: 'zed', name: 'Zed', text: 'z' };
    const q0 = deepFreeze(takeLibraryAbility(withCopy(), other).quest);
    expect(abilityDiffersFromLibrary(q0, v2)).toBe(true);
    const q1 = refreshAbilityInQuest(q0, v2)!;
    expect(q1.abilityDefs.map((a) => a.id)).toEqual(['bog', 'zed']);
    expect(q1.abilityDefs[0]).toEqual(v2);
    expect(abilityDiffersFromLibrary(q1, v2)).toBe(false);
    expect(q0.abilityDefs[0]).toEqual(v1); // undo = keep the old quest
  });
  it('a copy under a free id is a copy of the same library item', () => {
    const a = takeLibraryAbility(empty(), { ...v1, text: 'Other.' });
    const b = deepFreeze(takeLibraryAbility(a.quest, v1)); // bog-2, from "bog"
    expect(b.id).toBe('bog-2');
    expect(b.quest.abilityDefs[1]).toEqual({ ...v1, id: 'bog-2', libraryId: 'bog' });
    // only one copy is checked or updated with copyId
    expect(abilityDiffersFromLibrary(b.quest, v1, 'bog-2')).toBe(false);
    expect(abilityDiffersFromLibrary(b.quest, v1, 'bog')).toBe(true);
    const one = updateAbilityFromLibrary(b.quest, v2, 'bog-2');
    expect(one.ok && one.quest.abilityDefs).toEqual([
      { ...v1, text: 'Other.' },
      { ...v2, id: 'bog-2', libraryId: 'bog' },
    ]);
    // without copyId every copy of "bog" is brought in step, each under its own id
    const all = refreshAbilityInQuest(b.quest, v2)!;
    expect(all.abilityDefs).toEqual([v2, { ...v2, id: 'bog-2', libraryId: 'bog' }]);
    expect(b.quest.abilityDefs[0]?.text).toBe('Other.'); // the input quest is not changed
  });
  it('monsters keep using the ability', () => {
    let q = withCopy();
    const a = addMonster(q, 'orc', [4, 17]);
    if (!a.ok) throw new Error(a.error);
    const m = updateMonster(a.quest, 'm1', { abilities: ['bog'] });
    if (!m.ok) throw new Error(m.error);
    const r = updateAbilityFromLibrary(m.quest, v2);
    expect(r.ok && r.quest.monsters[0]?.abilities).toEqual(['bog']);
    q = m.quest;
    expect(q.abilityDefs).toHaveLength(1);
  });
});

describe('refresh a spell copy', () => {
  const v1 = { id: 'mud', name: 'Mud', tags: ['heroAdjacent' as const] };
  const v2 = { ...v1, name: 'Deep mud' };
  const withCopy = () => deepFreeze(takeLibrarySpell(empty(), v1).quest);

  it('offers nothing when the copy is the same, or the quest has none', () => {
    expect(spellDiffersFromLibrary(withCopy(), v1)).toBe(false);
    expect(refreshSpellInQuest(withCopy(), v1)).toBeUndefined();
    expect(refreshSpellInQuest(empty(), v2)).toBeUndefined();
    expect(updateSpellFromLibrary(empty(), v2).ok).toBe(false);
  });
  it('replaces the copy when the library changed', () => {
    const q0 = withCopy();
    expect(spellDiffersFromLibrary(q0, v2)).toBe(true);
    const q1 = refreshSpellInQuest(q0, v2)!;
    expect(q1.spellDefs).toEqual([v2]);
    expect(spellDiffersFromLibrary(q1, v2)).toBe(false);
    expect(q0.spellDefs[0]?.name).toBe('Mud');
  });
});

describe('refresh a companion', () => {
  const v1 = { id: 'ragnar', name: 'Sir Ragnar', defend: 2, body: 4, text: 'He helps.' };
  const v2 = { ...v1, body: 6, text: 'He helps more.' };
  const withNpc = (): Quest => {
    const r = addNpcFromCompanion(empty(), v1, [3, 4]);
    if (!r.ok) throw new Error(r.error);
    const m = addNpc(r.quest, { name: 'Other', cell: [5, 5], defend: 1, body: 1 });
    if (!m.ok) throw new Error(m.error);
    return deepFreeze(m.quest);
  };

  it('offers nothing when the character is the same, or the quest has none', () => {
    expect(companionDiffersFromLibrary(withNpc(), v1)).toBe(false);
    expect(refreshCompanionInQuest(withNpc(), v1)).toBeUndefined();
    expect(refreshCompanionInQuest(empty(), v2)).toBeUndefined();
    expect(updateNpcFromCompanion(empty(), v2).ok).toBe(false);
  });
  it('updates name, Defend, Body and text, and keeps the square, Move and Attack', () => {
    const q0 = withNpc();
    const withMove = {
      ...q0,
      npcs: q0.npcs.map((n) => (n.id === 'ragnar' ? { ...n, move: 3, attack: 2 } : n)),
    };
    expect(companionDiffersFromLibrary(withMove, v2)).toBe(true);
    const q1 = refreshCompanionInQuest(withMove, v2)!;
    expect(q1.npcs[0]).toEqual({
      id: 'ragnar',
      name: 'Sir Ragnar',
      cell: [3, 4],
      defend: 2,
      body: 6,
      move: 3,
      attack: 2,
      text: 'He helps more.',
    });
    expect(q1.npcs[1]).toEqual(withMove.npcs[1]);
    expect(companionDiffersFromLibrary(q1, v2)).toBe(false);
    expect(q0.npcs[0]?.body).toBe(4);
  });
  it('a character with another id is not the companion’s copy', () => {
    const q = withNpc();
    expect(companionDiffersFromLibrary(q, { ...v2, id: 'npc1' })).toBe(true); // the other character
    expect(companionDiffersFromLibrary(q, { ...v2, id: 'nobody' })).toBe(false);
  });
});

describe('the core flag of the library is not part of a copy', () => {
  const fear = CORE_SPELLS.find((x) => x.id === 'fear')!; // has core: true
  const withSpellUser = (): Quest => {
    const a = addMonster(empty(), 'orc', [4, 17]);
    if (!a.ok) throw new Error(a.error);
    const m = updateMonster(a.quest, 'm1', { spells: ['fear'] });
    if (!m.ok) throw new Error(m.error);
    return m.quest;
  };
  it('a copy of a core spell is not "different" because the library item has core: true', () => {
    const { core: _flag, ...plainFear } = fear;
    void _flag;
    const q = deepFreeze(keepCoreItemInQuest(withSpellUser(), 'spell', fear as never));
    expect(q.spellDefs).toEqual([plainFear]); // no core flag in the quest
    expect(spellDiffersFromLibrary(q, fear as never)).toBe(false);
    expect(refreshSpellInQuest(q, fear as never)).toBeUndefined();
    // a copy that leaves out the defaults the core item spells out (offerWhen: always)
    const short = { id: 'fear', name: fear.name, tags: [...fear.tags] };
    expect(spellDiffersFromLibrary({ ...q, spellDefs: [short] }, fear as never)).toBe(false);
  });
  it('an ability: the core flag and the default kind are ignored, and never copied', () => {
    const lib = { id: 'bog', name: 'Bog', text: 'Mud.', kind: 'ability' as const, core: true };
    const q = deepFreeze(takeLibraryAbility(empty(), lib as never).quest);
    expect(q.abilityDefs).toEqual([{ id: 'bog', name: 'Bog', text: 'Mud.', kind: 'ability' }]);
    const old = { ...q, abilityDefs: [{ id: 'bog', name: 'Bog', text: 'Mud.' }] };
    expect(abilityDiffersFromLibrary(old, lib as never)).toBe(false);
    const r = updateAbilityFromLibrary(old, { ...lib, text: 'Deep mud.' } as never);
    expect(r.ok && r.quest.abilityDefs).toEqual([
      { id: 'bog', name: 'Bog', text: 'Deep mud.', kind: 'ability' },
    ]);
  });
});

describe('origin id (libraryId) of a copy under a free id', () => {
  it('a changed core spell copied as fear-2 is refreshed from the library item "fear"', () => {
    const v1 = { id: 'fear', name: 'Terror', tags: ['heroAdjacent'] };
    const v2 = { ...v1, name: 'Great terror' };
    const t = takeLibrarySpell(empty(), v1);
    expect(t.id).toBe('fear-2');
    expect(t.quest.spellDefs).toEqual([{ ...v1, id: 'fear-2', libraryId: 'fear' }]);
    expect(originOf(t.quest.spellDefs[0]!)).toBe('fear');
    const q0 = deepFreeze(t.quest);
    expect(spellDiffersFromLibrary(q0, v1)).toBe(false);
    expect(takeLibrarySpell(q0, v1)).toEqual({ quest: q0, id: 'fear-2' }); // reused, no fear-3
    const q1 = refreshSpellInQuest(q0, v2)!;
    expect(q1.spellDefs).toEqual([{ ...v2, id: 'fear-2', libraryId: 'fear' }]);
    expect(q0.spellDefs[0]?.name).toBe('Terror');
  });
  it('editing the copy keeps its libraryId', () => {
    const t = takeLibrarySpell(empty(), { id: 'fear', name: 'Terror', tags: ['heroAdjacent'] });
    const r = updateSpell(t.quest, 'fear-2', { name: 'Dread' });
    expect(r.ok && r.quest.spellDefs[0]).toMatchObject({ id: 'fear-2', libraryId: 'fear' });
  });
  it('an enemy copy under a free id: refreshed in place, monsters keep it', () => {
    const lib = { abilities: [{ id: 'bog', name: 'Bog', text: 'Mud.' }], spells: [] };
    const other = { id: 'marsh', name: 'Other marsh', base: 'goblin' as const };
    const v1 = { id: 'marsh', name: 'Marsh', base: 'orc' as const, abilities: ['bog'] };
    const v2 = { ...v1, letter: 'M' };
    const quest0 = takeLibraryEnemy(empty(), other, lib).quest;
    // the ability id is taken by something else too: the enemy's copy lists bog-2
    const withBog = { ...quest0, abilityDefs: [{ id: 'bog', name: 'Bog', text: 'Other.' }] };
    const t = takeLibraryEnemy(withBog, v1, lib);
    expect(t.id).toBe('marsh-2');
    expect(t.quest.enemyDefs[1]).toEqual({
      ...v1,
      id: 'marsh-2',
      abilities: ['bog-2'],
      libraryId: 'marsh',
    });
    const a = addMonster(t.quest, 'orc', [4, 17]);
    if (!a.ok) throw new Error(a.error);
    const m = updateMonster(a.quest, 'm1', { enemy: 'marsh-2' });
    if (!m.ok) throw new Error(m.error);
    const q0 = deepFreeze(m.quest);
    expect(enemyDiffersFromLibrary(q0, v1, 'marsh-2')).toBe(false); // bog-2 came from bog
    expect(enemyDiffersFromLibrary(q0, v1, 'marsh')).toBe(true); // the other one
    expect(enemyDiffersFromLibrary(q0, v2, 'marsh-2')).toBe(true);
    const r = updateEnemyFromLibrary(q0, v2, lib, 'marsh-2');
    if (!r.ok) throw new Error(r.error);
    expect(r.quest.enemyDefs.map((e) => e.id)).toEqual(['marsh', 'marsh-2']);
    expect(r.quest.enemyDefs[0]).toEqual(q0.enemyDefs[0]);
    expect(r.quest.enemyDefs[1]).toEqual({
      ...v2,
      id: 'marsh-2',
      abilities: ['bog-2'],
      libraryId: 'marsh',
    });
    expect(r.quest.abilityDefs).toEqual(q0.abilityDefs); // bog-2 reused, no bog-3
    expect(r.quest.monsters[0]?.enemy).toBe('marsh-2');
    // "Update in all quests" brings both copies in step, each under its own id
    const all = refreshEnemyInQuest(q0, v2, lib)!;
    expect(all.enemyDefs.map((e) => [e.id, e.letter, e.libraryId])).toEqual([
      ['marsh', 'M', undefined],
      ['marsh-2', 'M', 'marsh'],
    ]);
    expect(q0.enemyDefs[1]?.letter).toBeUndefined();
  });
  it('a companion brought in twice: the second character remembers it, both refresh', () => {
    const v1 = { id: 'ragnar', name: 'Sir Ragnar', defend: 2, body: 4, text: 'He helps.' };
    const v2 = { ...v1, body: 6 };
    const a = addNpcFromCompanion(empty(), v1, [3, 4]);
    if (!a.ok) throw new Error(a.error);
    const b = addNpcFromCompanion(a.quest, v1, [5, 5]);
    if (!b.ok) throw new Error(b.error);
    expect(b.quest.npcs[0]).not.toHaveProperty('libraryId');
    expect(b.quest.npcs[1]).toMatchObject({ id: 'npc1', libraryId: 'ragnar', cell: [5, 5] });
    const q0 = deepFreeze({
      ...b.quest,
      npcs: b.quest.npcs.map((n) => (n.id === 'npc1' ? { ...n, move: 2, attack: 1 } : n)),
    });
    expect(companionDiffersFromLibrary(q0, v2, 'npc1')).toBe(true);
    const one = updateNpcFromCompanion(q0, v2, 'npc1');
    expect(one.ok && one.quest.npcs.map((n) => n.body)).toEqual([4, 6]);
    const all = refreshCompanionInQuest(q0, v2)!;
    expect(all.npcs.map((n) => n.body)).toEqual([6, 6]);
    expect(all.npcs[1]).toEqual({
      id: 'npc1',
      libraryId: 'ragnar',
      name: 'Sir Ragnar',
      cell: [5, 5],
      defend: 2,
      body: 6,
      move: 2,
      attack: 1,
      text: 'He helps.',
    });
    expect(q0.npcs[1]?.body).toBe(4);
  });
  it('a copy without libraryId is still matched by its id (older quests)', () => {
    const old = QuestSchema.parse({
      ...empty(),
      abilityDefs: [{ id: 'bog', name: 'Bog', text: 'Mud.' }],
    });
    const v2 = { id: 'bog', name: 'Bog', text: 'Deep mud.' };
    expect(abilityDiffersFromLibrary(old, v2)).toBe(true);
    expect(refreshAbilityInQuest(old, v2)!.abilityDefs).toEqual([v2]); // no libraryId added
  });
});

describe('libraryId in the quest file', () => {
  const files = import.meta.glob('../../content/quests/*.json', { eager: true, import: 'default' });
  it('bundled quests parse as before and carry no libraryId', () => {
    expect(Object.keys(files)).toContain('../../content/quests/q01-the-trial.json');
    for (const raw of Object.values(files)) {
      const q = QuestSchema.parse(raw);
      expect(JSON.stringify(q)).not.toContain('libraryId');
    }
  });
  it('survives export and loading, is not text to translate, and is never a library field', () => {
    const first = takeLibraryAbility(empty(), { id: 'bog', name: 'Bog', text: 'Other.' });
    const t = takeLibraryAbility(first.quest, { id: 'bog', name: 'Bog', text: 'Mud.' });
    const text = exportQuest(t.quest);
    expect(text).toContain('"libraryId": "bog"');
    const back = parseQuest(JSON.parse(text));
    expect(back.abilityDefs[1]).toEqual({
      id: 'bog-2',
      name: 'Bog',
      text: 'Mud.',
      libraryId: 'bog',
    });
    expect(Object.keys(questStrings(back)).filter((k) => k.includes('abilityDefs'))).toEqual([
      'quest:user-t:abilityDefs.bog.name',
      'quest:user-t:abilityDefs.bog.text',
      'quest:user-t:abilityDefs.bog-2.name',
      'quest:user-t:abilityDefs.bog-2.text',
    ]);
    // a library item never has it (saving a quest copy to the library leaves it out)
    expect(AbilityDefSchema.safeParse(back.abilityDefs[1]).success).toBe(false);
  });
});
