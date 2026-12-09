import { describe, expect, it } from 'vitest';
import { checkQuestFile } from './checkFile';
import { testQuestData } from './testQuest';

const base = () =>
  ({
    ...JSON.parse(JSON.stringify(testQuestData)),
    objectives: [{ id: 'o1', text: 'Slay the orc.', done: { monsterKilled: 'm1' } }],
  }) as Record<string, unknown>;
const patch = (p: Record<string, unknown>) => ({ ...base(), ...p });
const all = (r: ReturnType<typeof checkQuestFile>) => [...r.errors, ...r.warnings];

describe('checkQuestFile', () => {
  it('passes the fixture with no errors', () => {
    const r = checkQuestFile(base());
    expect(r.errors).toEqual([]);
    expect(r.ok).toBe(true);
  });

  it('accepts the file as text too', () => {
    expect(checkQuestFile(JSON.stringify(base())).ok).toBe(true);
  });

  const broken: [string, unknown, RegExp, string?][] = [
    ['text that is not JSON', '{ "id": ', /not valid JSON/],
    ['an array instead of an object', [], /one quest object/],
    ['null', null, /one quest object/],
    ['a number', 42, /one quest object/],
    ['no schemaVersion', { ...base(), schemaVersion: undefined }, /schemaVersion/, 'schemaVersion'],
    [
      'a future format version',
      patch({ formatVersion: 99 }),
      /format version 99.*Update the app/,
      'schemaVersion',
    ],
    ['a bad format version', patch({ formatVersion: 'two' }), /whole number/, 'schemaVersion'],
    ['a missing title', patch({ title: undefined }), /"title" is missing/, 'title'],
    ['a wrong type', patch({ number: 'one' }), /"number" must be a number/, 'number'],
    ['an unknown field', patch({ colour: 'red' }), /Unknown field/],
    [
      'a door that is not on a real edge',
      patch({ doors: [{ id: 'dx', a: [3, 17], b: [10, 5] }] }),
      /dx/,
      'dx',
    ],
    ['a start area that does not exist', patch({ start: { area: 'R99' } }), /R99/, 'start.area'],
    [
      'lettered furniture with no note',
      patch({ furniture: [{ id: 'f9', type: 'chest', cells: [[6, 14]], letter: 'Z' }] }),
      /letter Z has no note/,
      'furniture[0]',
    ],
  ];

  it.each(broken)('reports %s in plain words', (_name, input, message, element) => {
    const r = checkQuestFile(input);
    expect(r.ok).toBe(false);
    expect(r.errors.length).toBeGreaterThan(0);
    expect(r.errors.map((e) => e.message).join(' | ')).toMatch(message);
    if (element !== undefined)
      expect(r.errors.some((e) => e.path === element || e.element === element)).toBe(true);
  });

  it('gives every item a message, a path, no em-dash and a short text', () => {
    for (const [, input] of broken) {
      for (const item of all(checkQuestFile(input))) {
        expect(item.message.length).toBeGreaterThan(0);
        expect(item.message.length).toBeLessThan(200);
        expect(item.message).not.toMatch(new RegExp(`[${String.fromCharCode(0x2013, 0x2014)}]`));
        expect(item.path.length).toBeGreaterThan(0);
      }
    }
  });

  it('gives a JSON path and the element name for an error inside a list', () => {
    const r = checkQuestFile(patch({ monsters: [{ id: 'mx', type: 'dragon', cell: [1, 1] }] }));
    expect(r.ok).toBe(false);
    const e = r.errors[0]!;
    expect(e.path).toMatch(/^monsters\[0\]/);
    expect(e.element).toBe('mx');
  });

  it('does not throw on odd values', () => {
    for (const v of [undefined, true, 'x', Symbol.for('x'), () => 1, { schemaVersion: 1 }])
      expect(() => checkQuestFile(v)).not.toThrow();
    const cyc: Record<string, unknown> = { schemaVersion: 1 };
    cyc.self = cyc;
    expect(() => checkQuestFile(cyc)).not.toThrow();
  });

  it('warns about personal text and still passes', () => {
    const r = checkQuestFile(patch({ intro: { summary: 's', userText: 'mine' } }));
    expect(r.ok).toBe(true);
    expect(r.warnings.map((w) => w.path)).toContain('intro.userText');
  });
});
