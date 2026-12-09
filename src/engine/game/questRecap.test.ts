import { describe, expect, it } from 'vitest';
import { buildLevel } from '../board/level';
import { testQuest, testQuestData } from '../quest/testQuest';
import type { GameEvent } from './events';
import { questRecap } from './questRecap';
import { initialState, reduce } from './reducer';
import type { GameState } from './state';

// The test quest (see testQuest.ts): start room R20, d2 into R17 (orc m1, chest f1, secret door s1
// to R18 where the goblin m2 waits). The note below sits in R18 and the objective needs a flag.
const SECRET_TEXT = 'A hidden cellar waits behind the far wall.';
const level = buildLevel(
  testQuest({
    notes: [
      ...testQuestData.notes,
      {
        id: 'n-r18',
        trigger: { type: 'areaRevealed', area: 'R18' },
        effects: [{ type: 'showText', text: SECRET_TEXT }],
      },
      {
        id: 'n-r17',
        trigger: { type: 'areaRevealed', area: 'R17' },
        effects: [{ type: 'showText', text: 'Dust hangs in the air.' }],
      },
    ],
    objectives: [
      { id: 'o1', text: 'Kill the orc', done: { monsterKilled: 'm1' } },
      { id: 'o2', text: 'Find the cellar', done: { flag: 'cellar' } },
    ],
  }),
);

const run = (...events: GameEvent[]): GameState =>
  events.reduce((s, e) => reduce(level, s, e).state, initialState(level, 1));

describe('questRecap', () => {
  it('at the start: one room, nothing found', () => {
    const r = questRecap(level, run());
    expect(r.roomsEntered).toBe(1);
    expect(r.slain).toEqual([]);
    expect(r.slainTotal).toBe(0);
    expect(r.secretDoorsFound).toBe(0);
    expect(r.treasureRoomsSearched).toBe(0);
    expect(r.notesRead).toBe(0);
    expect(r.turns).toBe(1);
    expect(r.heroesDied).toEqual([]);
    expect(r.objectives.map((o) => [o.id, o.done])).toEqual([
      ['o1', false],
      ['o2', false],
    ]);
    expect(r.goalDone).toBe(false);
    expect(r.outcome).toBeUndefined();
  });

  it('counts what the players did', () => {
    const s = run(
      { type: 'OPEN_DOOR', door: 'd2' },
      { type: 'MONSTER_KILL', monster: 'm1' },
      { type: 'ADD_MONSTER', monsterType: 'goblin', cell: [2, 15] },
      { type: 'MONSTER_KILL', monster: 'w1' },
      { type: 'SEARCH_SECRET_DOORS', area: 'R17', override: true },
      { type: 'SEARCH_TREASURE', room: 'R17', hero: 'dwarf', override: true },
      { type: 'ZARGON_TURN_END' },
      { type: 'HERO_DIED', hero: 'elf' },
    );
    const r = questRecap(level, s);
    expect(r.roomsEntered).toBe(2);
    expect(r.slain.map((g) => [g.type, g.count])).toEqual([
      ['goblin', 1],
      ['orc', 1],
    ]);
    expect(r.slainTotal).toBe(2);
    expect(r.secretDoorsFound).toBe(1);
    expect(r.treasureRoomsSearched).toBe(1);
    expect(r.notesRead).toBe(1);
    expect(r.turns).toBe(2);
    expect(r.heroesDied).toEqual(['elf']);
    expect(r.objectives.find((o) => o.id === 'o1')?.done).toBe(true);
    expect(r.goalDone).toBe(false);
  });

  it('reports how the quest ended', () => {
    const s = run({ type: 'END_QUEST', outcome: 'fell' });
    expect(questRecap(level, s).outcome).toBe('fell');
  });

  it('an escaped monster is not slain', () => {
    const s = run(
      { type: 'OPEN_DOOR', door: 'd2' },
      { type: 'MONSTER_LEAVE', monster: 'm1', reason: 'escaped' },
    );
    expect(questRecap(level, s).slainTotal).toBe(0);
  });

  it('never shows what was not found', () => {
    // The secret door s1 is hidden, the note of R18 did not fire, the goblin m2 was not seen.
    const s = run(
      { type: 'OPEN_DOOR', door: 'd2' },
      { type: 'SEARCH_TREASURE', room: 'R17', hero: 'dwarf', override: true },
    );
    const r = questRecap(level, s);
    expect(r.secretDoorsFound).toBe(0);
    expect(r.notesRead).toBe(1);
    const json = JSON.stringify(r);
    expect(json).not.toContain(SECRET_TEXT);
    expect(json).not.toContain('s1');
    expect(json).not.toContain('goblin');
    expect(json).not.toContain('m2');
  });
});
