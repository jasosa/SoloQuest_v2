import { describe, expect, it } from 'vitest';
import type { QuestRecap } from '../../engine/game/questRecap';
import { recapLines } from './recapLines';

const base: QuestRecap = {
  roomsEntered: 0,
  slain: [],
  slainTotal: 0,
  secretDoorsFound: 0,
  treasureRoomsSearched: 0,
  notesRead: 0,
  turns: 0,
  heroesDied: [],
  objectives: [],
  goalDone: false,
  outcome: 'stairs',
};
const name = (h: string) => h.toUpperCase();

describe('recapLines', () => {
  it('keeps only Turns when everything else is 0', () => {
    expect(recapLines(base, name)).toEqual(['Turns 0']);
  });
  it('writes the facts in plain words', () => {
    const r: QuestRecap = {
      ...base,
      turns: 24,
      roomsEntered: 5,
      slain: [
        { type: 'orc', name: 'Orc', count: 3 },
        { type: 'mummy', name: 'Mummy', count: 1 },
      ],
      slainTotal: 4,
      secretDoorsFound: 2,
      treasureRoomsSearched: 1,
      notesRead: 3,
      heroesDied: ['wizard'],
    };
    expect(recapLines(r, name)).toEqual([
      'Turns 24',
      'Rooms entered 5',
      'Slain: 3 Orcs, 1 Mummy',
      'Secret doors found 2',
      'Rooms searched for treasure 1',
      'Notes read 3',
      'Heroes fallen: WIZARD',
    ]);
  });
});
