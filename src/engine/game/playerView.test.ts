import { describe, expect, it } from 'vitest';
import { buildLevel } from '../board/level';
import { testQuest, testQuestData } from '../quest/testQuest';
import { initialState, reduce } from './reducer';
import { playerView, revealDiff } from './playerView';

// The test quest (see testQuest.ts), the part used here:
//
//   x:   0 1 2 3 4 | 5 6 7 8 | 9 10
//   y14    R20 R20 .  d2 -> R17 (chest f1 at 6-7,14)   R17 | d3 | R18
//   y15    R20 ...  d2  m1 at (6,15)                   R18: goblin m2 at (10,15)
//   y17    R20 ... d1 down to the corridor (3,17)|(3,18)
//   secret door s1 between R17 and R18 at y17, false door x1 on R20 | R12
const SEED = 1;
const level = buildLevel(
  testQuest({
    notes: [
      ...testQuestData.notes,
      {
        id: 'n-r17',
        trigger: { type: 'areaRevealed', area: 'R17' },
        effects: [{ type: 'showText', text: 'Dust hangs in the air.' }],
      },
    ],
  }),
);

describe('revealDiff', () => {
  const start = initialState(level, SEED);

  it('an event that shows nothing gives an empty diff', () => {
    const d = revealDiff(level, start, start);
    expect(d.empty).toBe(true);
    expect(d.newSquares).toBe(0);
  });

  it('opening a door into a room lists what the room shows', () => {
    const next = reduce(level, start, { type: 'OPEN_DOOR', door: 'd2' }).state;
    const d = revealDiff(level, start, next);
    expect(d.empty).toBe(false);
    expect(d.newSquares).toBeGreaterThan(0);
    expect(d.cells.every((c) => next.seenCells.has(c) && !start.seenCells.has(c))).toBe(true);
    expect(d.monsters).toEqual([{ type: 'orc', name: 'Orc', count: 1, ids: ['m1'] }]);
    expect(d.furniture).toEqual([{ type: 'chest', count: 1, ids: ['f1'] }]);
    expect(d.traps).toEqual(['t1']);
    expect(d.doors).toContain('d3');
    expect(d.notes.map((n) => n.texts)).toEqual([['Dust hangs in the air.']]);
  });

  it('never lists secrets: secret door, hidden monster, trap kind, chest trap, unseen room', () => {
    const next = reduce(level, start, { type: 'OPEN_DOOR', door: 'd2' }).state;
    const d = revealDiff(level, start, next);
    const text = JSON.stringify(d);
    expect(d.doors).not.toContain('s1');
    expect(d.monsters.flatMap((g) => g.ids)).not.toContain('m3');
    expect(d.monsters.flatMap((g) => g.ids)).not.toContain('m2'); // R18 is still unseen
    expect(d.traps).not.toContain('t2'); // the chest trap is not on the map before a search
    expect(text).not.toMatch(/pit|spear|chest trap/);
  });

  it('a door that only opened is not new', () => {
    const a = reduce(level, start, { type: 'OPEN_DOOR', door: 'd2' }).state;
    const b = reduce(level, a, { type: 'OPEN_DOOR', door: 'd3' }).state;
    const d = revealDiff(level, a, b);
    expect(d.doors).not.toContain('d3');
    expect(d.monsters).toEqual([{ type: 'goblin', name: 'Goblin', count: 1, ids: ['m2'] }]);
  });

  it('a monster that is already dead or seen before is not listed again', () => {
    const a = reduce(level, start, { type: 'OPEN_DOOR', door: 'd2' }).state;
    const b = reduce(level, a, { type: 'OPEN_DOOR', door: 'd3' }).state;
    expect(revealDiff(level, b, b).monsters).toEqual([]);
  });
});

describe('playerView', () => {
  it('draws only seen things and tells no door kind or armed trap kind', () => {
    const s = reduce(level, initialState(level, SEED), { type: 'OPEN_DOOR', door: 'd2' }).state;
    const v = playerView(level, s);
    expect(v.monsters.map((m) => m.id)).toEqual(['m1']);
    expect(v.furniture.map((f) => f.id)).toEqual(['f1']);
    expect(v.doors.every((d) => !('kind' in d))).toBe(true);
    expect(v.traps.every((t) => t.state !== 'armed' || t.kind === undefined)).toBe(true);
  });
});
