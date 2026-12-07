import { describe, expect, it } from 'vitest';
import { board } from '../../engine/board/board';
import type { ReactElement } from 'react';
import { doorPiece, tokenBox } from './draw';
import {
  cornerTurn,
  isThemeToken,
  mergeThemes,
  monsterPicture,
  needsTurn,
  teamKeys,
  teamPicture,
  tileFor,
  tuned,
  type Theme,
} from './theme';

describe('tileFor', () => {
  it('gives nothing when there are no tiles', () => {
    expect(tileFor([], 3, 4)).toBeUndefined();
  });
  it('always gives the same tile to the same square', () => {
    const tiles = ['a', 'b', 'c', 'd'];
    expect(tileFor(tiles, 5, 7)).toBe(tileFor(tiles, 5, 7));
  });
  it('uses every variant over a board, so the floor does not repeat', () => {
    const tiles = ['a', 'b', 'c', 'd'];
    const used = new Set<string | undefined>();
    for (let y = 0; y < 19; y++) for (let x = 0; x < 26; x++) used.add(tileFor(tiles, x, y));
    expect(used.size).toBe(4);
  });
});

describe('needsTurn', () => {
  const table = { href: 'x', cells: [2, 1] as const };
  it('turns a landscape picture that stands upright on the board', () => {
    expect(needsTurn(table, 1, 2)).toBe(true);
  });
  it('does not turn it when it already fits', () => {
    expect(needsTurn(table, 2, 1)).toBe(false);
  });
  it('never turns square pieces or pictures without a size', () => {
    expect(needsTurn({ href: 'x', cells: [1, 1] }, 1, 2)).toBe(false);
    expect(needsTurn({ href: 'x' }, 1, 2)).toBe(false);
    expect(needsTurn(table, 2, 2)).toBe(false);
  });
});

describe('cornerTurn (stairs)', () => {
  // the stairs of each quest are 2 x 2 squares in a room; the picture's solid corner is the top left
  const stairs = (x: number, y: number) =>
    [
      [x, y],
      [x + 1, y],
      [x, y + 1],
      [x + 1, y + 1],
    ] as const;

  it('does not turn stairs that are in the top left corner of their room (quest 1)', () => {
    expect(cornerTurn(board, stairs(1, 14), 'topLeft')).toBe(0);
  });
  it('turns stairs that are in the bottom left corner by 270 degrees (quest 10)', () => {
    expect(cornerTurn(board, stairs(1, 16), 'topLeft')).toBe(270);
  });
  it('does not turn stairs that are not in a corner of their room (quest 2, middle of the centre room)', () => {
    expect(cornerTurn(board, stairs(10, 7), 'topLeft')).toBe(0);
  });
  it('turns by the difference when the picture has another solid corner', () => {
    // a picture whose solid corner is the top right: stairs in the top left need 270 degrees
    expect(cornerTurn(board, stairs(1, 14), 'topRight')).toBe(270);
  });
});

describe('isThemeToken', () => {
  const theme = { id: 't', name: 't', monster: { orc: 'x' } };
  it('is a whole token only when the picture comes from the theme', () => {
    expect(isThemeToken(theme, undefined, 'orc')).toBe(true);
    expect(isThemeToken(theme, 'data:own', 'orc')).toBe(false);
    expect(isThemeToken(theme, undefined, 'goblin')).toBe(false);
  });
});

describe("an enemy's own picture is the whole token", () => {
  const theme: Theme = {
    id: 't',
    name: 't',
    monster: { orc: 'pack' },
    tune: { monster: { orc: { scale: 2 } } },
  };
  it('wins over the pack picture, so no fill or rim is drawn', () => {
    expect(monsterPicture(theme, 'data:own', 'orc')).toBe('data:own');
    expect(monsterPicture(theme, undefined, 'orc')).toBe('pack');
    expect(monsterPicture(theme, undefined, 'goblin')).toBeUndefined();
  });
  it('does not take the pack scale and shift', () => {
    const own = tokenBox(theme, 'orc', 50, 50, 34, undefined, true);
    const pack = tokenBox(theme, 'orc', 50, 50, 34);
    expect(own.width).toBeLessThan(pack.width);
  });
});

describe('tuned (scale and offset of a picture)', () => {
  it('is the normal box, centered, when there is no tune', () => {
    expect(tuned(100, 50, 32, 32, 34)).toEqual({ x: 84, y: 34, width: 32, height: 32 });
  });
  it('scales around the center, also above 1', () => {
    expect(tuned(100, 50, 32, 32, 34, { scale: 2 })).toEqual({
      x: 68,
      y: 18,
      width: 64,
      height: 64,
    });
    expect(tuned(100, 50, 32, 32, 34, { scale: 0.5 })).toEqual({
      x: 92,
      y: 42,
      width: 16,
      height: 16,
    });
  });
  it('moves by an offset in squares', () => {
    expect(tuned(100, 50, 32, 32, 34, { offset: [0.5, -1] })).toEqual({
      x: 84 + 17,
      y: 34 - 34,
      width: 32,
      height: 32,
    });
  });
  it('scales first, then moves', () => {
    expect(tuned(0, 0, 10, 10, 20, { scale: 3, offset: [1, 0] })).toEqual({
      x: 20 - 15,
      y: -15,
      width: 30,
      height: 30,
    });
  });
});

describe('false door slot', () => {
  it('merges slot by slot: an expansion false door keeps the core closed door', () => {
    const core: Theme = { id: 'c', name: 'C', door: { closed: 'c.png', falseDoor: 'cf.png' } };
    const box: Theme = { id: 'x', name: 'X', door: { falseDoor: 'xf.png' } };
    expect(mergeThemes(core, box).door).toEqual({ closed: 'c.png', falseDoor: 'xf.png' });
  });

  it('is drawn like a closed door: centred on the wall edge, one square by the door thickness, stretched', () => {
    const theme: Theme = { id: 't', name: 'T', door: { falseDoor: 'f.png' } };
    const el = doorPiece(theme, 'falseDoor', 100, 200, false, 34) as ReactElement<{
      x: number;
      y: number;
      width: number;
      height: number;
      preserveAspectRatio: string;
      transform?: string;
    }>;
    expect(el.props).toMatchObject({ x: 83, y: 193, width: 34, height: 14 });
    expect(el.props.preserveAspectRatio).toBe('none');
    expect(el.props.transform).toBeUndefined();
    const vertical = doorPiece(theme, 'falseDoor', 100, 200, true, 34) as ReactElement<{
      transform?: string;
    }>;
    expect(vertical.props.transform).toBe('rotate(90 100 200)');
    // no picture: null, and the boards keep the cross
    expect(
      doorPiece({ id: 'c', name: 'C', door: { closed: 'c.png' } }, 'falseDoor', 0, 0, false, 34),
    ).toBeNull();
  });
});

describe('team pictures (decision 121)', () => {
  const theme: Theme = {
    id: 't',
    name: 't',
    team: {
      barbarian: 'b.png',
      'hero:female-barbarian': 'fb.png',
      'merc:swordsman': 's.png',
    },
    tune: { team: { 'merc:swordsman': { scale: 1.2 } } },
  };
  it('is found by the id of the member, not by hero class', () => {
    expect(teamPicture(theme, 'barbarian')?.href).toBe('b.png');
    expect(teamPicture(theme, 'hero:female-barbarian')?.href).toBe('fb.png');
    expect(teamPicture(theme, 'hero:other-barbarian')).toBeUndefined();
    expect(teamPicture(theme, 'dwarf')).toBeUndefined();
  });
  it('dresses a second one of a type with the picture of the type, with its tune', () => {
    expect(teamPicture(theme, 'merc:swordsman-2')).toEqual({
      href: 's.png',
      tune: { scale: 1.2 },
    });
    expect(teamKeys('merc:swordsman-2')).toEqual(['merc:swordsman-2', 'merc:swordsman']);
    expect(teamKeys('barbarian')).toEqual(['barbarian']);
  });
  it('keeps the digits of a hero or companion id', () => {
    expect(teamKeys('hero:knight-2')).toEqual(['hero:knight-2']);
    expect(teamKeys('npc:guard-3')).toEqual(['npc:guard-3']);
    expect(teamKeys('ally:wolf-2')).toEqual(['ally:wolf-2', 'ally:wolf']);
  });
  it('dresses a mercenary with the enemy picture of its type when the pack has no team picture', () => {
    const fz: Theme = {
      id: 'f',
      name: 'f',
      enemy: { scout: 'sc.png', swordsman: 'sw.png' },
      tune: { enemy: { scout: { scale: 1.3 } } },
      team: { 'merc:swordsman': 'own.png' },
    };
    expect(teamPicture(fz, 'merc:scout')).toEqual({ href: 'sc.png', tune: { scale: 1.3 } });
    expect(teamPicture(fz, 'merc:scout-2')).toEqual({ href: 'sc.png', tune: { scale: 1.3 } });
    expect(teamPicture(fz, 'merc:swordsman-2')?.href).toBe('own.png');
    expect(teamPicture(fz, 'merc:halberdier')).toBeUndefined();
    expect(teamPicture(fz, 'ally:scout')).toBeUndefined();
    expect(teamPicture(fz, 'npc:scout')).toBeUndefined();
  });
  it('is merged slot by slot over the core pack', () => {
    const child: Theme = { id: 'c', name: 'c', team: { 'ally:wolf': 'w.png' } };
    expect(mergeThemes(theme, child).team).toMatchObject({
      barbarian: 'b.png',
      'ally:wolf': 'w.png',
    });
  });
});
