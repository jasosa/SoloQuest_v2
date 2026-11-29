import { describe, expect, it } from 'vitest';
import { buildLevel } from '../board/level';
import { testQuest } from '../quest/testQuest';
import { validateQuest } from '../quest/validate';
import type { GameEvent } from './events';
import { initialState, reduce, replay, undo } from './reducer';

const SEED = 3;
const lvOf = (patch: Record<string, unknown> = {}) => buildLevel(testQuest(patch));
const level = lvOf();
const reveal = (x: number, y: number): GameEvent => ({ type: 'REVEAL_AREA', cell: [x, y] });
const run = (...events: GameEvent[]) => replay(level, SEED, events);
const text = (t: string) => ({ type: 'showText', text: t }) as const;
const code = (f: () => unknown) => {
  try {
    f();
  } catch (e) {
    return (e as { code?: string }).code;
  }
  return undefined;
};

describe('REVEAL_AREA (decision 95)', () => {
  it('a room square reveals the room exactly as its door does', () => {
    const byDoor = run({ type: 'OPEN_DOOR', door: 'd2' }); // R17: orc m1, chest f1, pit t1
    const byTap = run(reveal(6, 15));
    for (const key of [
      'seenCells',
      'seenFurniture',
      'seenMonsters',
      'seenTraps',
      'seenDoors',
      'seenBlocks',
      'revealedRooms',
    ] as const)
      expect([...byTap[key]].sort(), key).toEqual([...byDoor[key]].sort());
    expect(byTap.seenMonsters.has('m1')).toBe(true);
    expect(byTap.seenFurniture.has('f1')).toBe(true);
    expect(byTap.seenTraps.has('t1')).toBe(true);
    expect(byTap.openDoors.size).toBe(0); // the door stays closed
    expect(byTap.seenDoors.has('d3')).toBe(true); // a closed door on the room's walls shows
  });

  it('a door touched only by a block shows from the open side, not from the block side', () => {
    // Row y=15 (a block on a door square is valid quest data, decision 116):
    //   x:  4 5 6 7 8 9 10
    //       d . . . B D .      d2 open start door, B block (8,15), D = d3 between (8,15) and (9,15)
    //       R20 | R17    | R18
    const lv = lvOf({ blocks: [{ cells: [[8, 15]] }, { cells: [[8, 18]] }] });
    const r17 = replay(lv, SEED, [reveal(6, 15)]);
    expect(r17.seenBlocks.has('b1')).toBe(true); // the block is drawn
    expect(r17.seenCells.has('8,15')).toBe(false); // a block square is not a floor square
    expect(r17.seenDoors.has('d3')).toBe(false); // its only room-side square is the block
    const both = replay(lv, SEED, [reveal(6, 15), reveal(10, 15)]);
    expect(both.seenDoors.has('d3')).toBe(true); // R18 was revealed: the door shows from there
  });

  it('a door whose far side is a block opens and shows the block, not the room behind it', () => {
    // Same row as above: heroes in R18 open d3, the far square (8,15) is block b1 in R17.
    const lv = lvOf({ blocks: [{ cells: [[8, 15]] }, { cells: [[8, 18]] }] });
    expect(validateQuest(lv.quest, lv.board)).toEqual([]);
    expect(code(() => replay(lv, SEED, [{ type: 'OPEN_DOOR', door: 'd3' }]))).toBe('DOOR_NOT_SEEN');
    const s = replay(lv, SEED, [reveal(10, 15), { type: 'OPEN_DOOR', door: 'd3' }]);
    expect(s.openDoors.has('d3')).toBe(true);
    expect(s.seenBlocks.has('b1')).toBe(true); // the block is drawn
    expect(s.seenCells.has('8,15')).toBe(false); // the block square stays a block
    expect(s.revealedRooms.has('R17')).toBe(false); // the room behind the block stays hidden
    expect(s.seenCells.has('6,15')).toBe(false);
    expect(s.seenMonsters.has('m1')).toBe(false);
  });

  it('a room hidden behind a block is revealed later by another door or by REVEAL_AREA', () => {
    const lv = lvOf({ blocks: [{ cells: [[8, 15]] }, { cells: [[8, 18]] }] });
    const open = [reveal(10, 15), { type: 'OPEN_DOOR', door: 'd3' }] as GameEvent[];
    const byDoor = replay(lv, SEED, [...open, { type: 'OPEN_DOOR', door: 'd2' }]);
    expect(byDoor.revealedRooms.has('R17')).toBe(true);
    expect(byDoor.seenMonsters.has('m1')).toBe(true);
    const byTap = replay(lv, SEED, [...open, reveal(6, 15)]);
    expect(byTap.revealedRooms.has('R17')).toBe(true);
    // undo drops the last event and replays
    const back = undo(lv, SEED, [...open, reveal(6, 15)]);
    expect(back.state.revealedRooms.has('R17')).toBe(false);
  });

  it('gives a revealed prompt with the new squares, and fires monsterSeen and areaRevealed notes', () => {
    const lv = lvOf({
      notes: [
        {
          id: 'n17',
          trigger: { type: 'areaRevealed', area: 'R17' },
          effects: [text('A messy room.')],
        },
        {
          id: 'orc',
          trigger: { type: 'monsterSeen', monster: 'm1' },
          effects: [text('The orc growls.')],
        },
      ],
    });
    const r = reduce(lv, initialState(lv, SEED), reveal(6, 15));
    const kinds = r.prompts.map((p) => p.kind);
    expect(kinds).toContain('revealed');
    const shown = r.prompts.flatMap((p) => (p.kind === 'note' ? p.texts : []));
    expect(shown).toEqual(expect.arrayContaining(['A messy room.', 'The orc growls.']));
    const rev = r.prompts.find((p) => p.kind === 'revealed');
    expect(rev && 'cells' in rev && rev.cells.includes('5,15')).toBe(true);
    expect(r.state.notesFired).toEqual(expect.arrayContaining(['n17', 'orc']));
  });

  it('a corridor square reveals what is in sight from it, and stops at a block', () => {
    const s = run(reveal(3, 18));
    expect(s.seenCells.has('3,18')).toBe(true);
    expect(s.seenCells.has('0,18')).toBe(true);
    expect(s.seenCells.has('7,18')).toBe(true);
    expect(s.seenCells.has('9,18')).toBe(false); // the block at (8,18) hides it
    expect(s.seenTraps.has('t3')).toBe(true); // the spear trap at (5,18)
    expect(s.revealedRooms.size).toBe(1); // closed doors hide the rooms: only the start room
    expect(s.looked.has('3,18')).toBe(true);
  });

  it('refuses rock, a seen square and a room that is already revealed, so no event is kept', () => {
    expect(code(() => run(reveal(13, 0)))).toBe('REVEAL_ROCK');
    expect(code(() => run(reveal(2, 15)))).toBe('REVEAL_SEEN'); // the start room
    expect(code(() => run(reveal(6, 15), reveal(7, 16)))).toBe('REVEAL_SEEN');
    expect(code(() => run(reveal(3, 18), reveal(3, 18)))).toBe('REVEAL_SEEN');
    expect(code(() => run(reveal(99, 3)))).toBe('BAD_CELL');
  });

  it('is one event: undo drops it and replay is exact', () => {
    const events = [reveal(6, 15)];
    const a = replay(level, SEED, events);
    const b = replay(level, SEED, events);
    expect(a).toEqual(b);
    const u = undo(level, SEED, events);
    expect(u.events).toEqual([]);
    expect(u.state).toEqual(initialState(level, SEED));
  });

  it('an old SHOW_LAYOUT event in a save replays and changes nothing', () => {
    const old: GameEvent = { type: 'SHOW_LAYOUT', cell: [6, 15] };
    expect(run(old)).toEqual(run());
    const s = run(old, { type: 'OPEN_DOOR', door: 'd2' });
    expect(s.seenMonsters.has('m1')).toBe(true);
  });
});
