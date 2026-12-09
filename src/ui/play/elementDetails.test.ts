import { describe, expect, it } from 'vitest';
import { doorDetails, furnitureDetails, monsterDetails, trapDetails } from './elementDetails';

describe('elementDetails', () => {
  it('a door is always a closed door', () => {
    expect(doorDetails({ both: false, magic: false, buttons: [] }).what).toBe('Closed door');
    expect(doorDetails({ both: true, magic: true, buttons: ['Go'] }).buttons).toEqual(['Go']);
  });

  it('furniture gets its size from its squares', () => {
    const d = furnitureDetails({
      name: 'Bookcase',
      cells: [
        [3, 4],
        [4, 4],
        [5, 4],
      ],
      buttons: [],
    });
    expect(d.what).toBe('Bookcase. Furniture, 3 x 1 squares');
  });

  it('an armed trap never names its kind', () => {
    const d = trapDetails({
      trap: { state: 'armed', kind: 'pit' },
      kindName: 'Pit trap',
      buttons: [],
    });
    expect(d.what).toBe('Trap. The kind is not known');
    expect(JSON.stringify(d)).not.toContain('Pit');
    const s = trapDetails({
      trap: { state: 'sprung', kind: 'pit' },
      kindName: 'Pit trap',
      buttons: [],
    });
    expect(s.what).toBe('Trap. Pit trap');
  });

  it('a monster lists printed numbers, state and abilities', () => {
    const d = monsterDetails({
      m: {
        name: 'Gargoyle',
        stats: { move: 6, att: 4, def: 5, body: 5, mind: 4 },
        body: 3,
        maxBody: 5,
        state: 'stone',
        special: true,
        abilities: [{ id: 'a', name: 'Made of stone', text: 'x' }] as never,
      },
      code: 'G1',
      buttons: ['Open'],
    });
    expect(d.what).toBe('G1 Gargoyle');
    expect(d.facts[0]).toBe('Move 6, Att 4, Def 5, Body 5, Mind 4');
    expect(d.facts).toContain('Special monster');
    expect(d.facts).toContain('Stone. It does not act.');
    expect(d.facts).toContain('Made of stone');
    expect(d.buttons).toEqual(['Open']);
  });
});
