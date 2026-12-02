import { describe, expect, it } from 'vitest';
import { questStrings, translateQuest } from '../../i18n/questText';
import { parseQuest } from '../quest/loader';
import type { Effect, MonsterDef, Note, Quest } from '../quest/schema';
import { testQuest } from '../quest/testQuest';
import { exportQuest, importQuest } from './io';
import { updateMonster } from './ops';
import { addNote, updateNote } from './notes';
import { effectCounter, fixEffects, fixTraits, IdCounter, keyIds } from './textIds';

const files = import.meta.glob('../../content/quests/*.json', { eager: true, import: 'default' });
const bundled = Object.values(files).map((raw) => parseQuest(raw));

const good = (r: ReturnType<typeof updateNote>): Quest => {
  if (!r.ok) throw new Error(r.error);
  return r.quest;
};

const text = (t: string): Effect => ({ type: 'showText', text: t });
const choice = (labels: string[]): Effect => ({
  type: 'promptChoice',
  text: 'Pull it?',
  options: labels.map((label) => ({ label, effects: [text(`${label} said`)] })),
});

/** A quest with one note of three effects, none with an id, as a bundled quest has them. */
const base = () =>
  testQuest({
    id: 'user-ids',
    objectives: [{ id: 'o1', text: 'Pull the lever.' }],
    notes: [
      {
        id: 'n-B',
        trigger: { type: 'manual', label: 'Pull' },
        effects: [text('One.'), choice(['Yes', 'No']), text('Three.')],
      },
      {
        id: 'n-end',
        trigger: { type: 'manual', label: 'End' },
        effects: [{ type: 'completeObjective', objective: 'o1' }],
      },
    ],
    monsters: [{ id: 'm1', type: 'goblin', cell: [10, 1], traits: ['Slow.', 'Loud.', 'Mean.'] }],
  });

const note = (q: Quest, id = 'n-B'): Note => q.notes.find((n) => n.id === id)!;
const effectsOf = (q: Quest) => note(q).effects;
const strings = (q: Quest) => questStrings(q);

/** Every key of `before` that is still in `after` names the same text. */
function sameTexts(before: Record<string, string>, after: Record<string, string>) {
  for (const [k, v] of Object.entries(after)) if (k in before) expect(v, k).toBe(before[k]);
}

describe('keyIds', () => {
  it('uses the ids of a fully keyed list, else positions', () => {
    expect(keyIds(['a', 'b'])).toEqual(['a', 'b']);
    expect(keyIds(['a', undefined])).toEqual(['0', '1']);
    expect(keyIds(['a', 'a'])).toEqual(['0', '1']);
    expect(keyIds([])).toEqual([]);
  });
});

describe('IdCounter', () => {
  it('hands out one more than the highest id of each prefix', () => {
    const c = new IdCounter(['e2', 'e10', 'o1', '3', 'x']);
    expect(c.next('e')).toBe('e11');
    expect(c.next('e')).toBe('e12');
    expect(c.next('o')).toBe('o2');
    expect(c.next('t')).toBe('t1');
  });
});

describe('effect ids', () => {
  it('leaves a note without ids as it is when its lists keep their shape', () => {
    const q = base();
    const same = good(updateNote(q, 'n-B', { effects: effectsOf(q) }));
    expect(note(same)).toEqual(note(q));
    const fresh = good(addNote(q, { effects: [text('A.'), text('B.')] }));
    expect(fresh.notes.at(-1)!.effects).toEqual([text('A.'), text('B.')]);
  });

  it('gives new effects fresh, unique ids', () => {
    const q = good(addNote(testQuest(), { id: 'n1' }));
    const r = good(updateNote(q, 'n1', { effects: [text('A.'), text('B.'), text('A.')] }));
    expect(note(r, 'n1').effects.map((e) => e.id)).toEqual(['e1', 'e2', 'e3']);
    // a later effect goes past the highest id in the whole quest
    const more = good(updateNote(r, 'n-m3', { effects: [...note(r, 'n-m3').effects, text('C.')] }));
    expect(note(more, 'n-m3').effects.at(-1)!.id).toBe('e4');
  });

  it('keeps every old key when an effect goes in front', () => {
    const q = base();
    const r = good(updateNote(q, 'n-B', { effects: [text('New.'), ...effectsOf(q)] }));
    expect(effectsOf(r).map((e) => e.id)).toEqual(['e1', '0', '1', '2']);
    const before = strings(q);
    const after = strings(r);
    for (const [k, v] of Object.entries(before)) expect(after[k], k).toBe(v);
    expect(after['quest:user-ids:notes.n-B.effects.e1.text']).toBe('New.');
  });

  it('keeps the keys of the other effects when one is removed or they are reordered', () => {
    const q = base();
    const [a, b, c] = effectsOf(q);
    const removed = good(updateNote(q, 'n-B', { effects: [a!, c!] }));
    expect(effectsOf(removed).map((e) => e.id)).toEqual(['0', '2']);
    sameTexts(strings(q), strings(removed));
    expect(strings(removed)['quest:user-ids:notes.n-B.effects.2.text']).toBe('Three.');

    const swapped = good(updateNote(q, 'n-B', { effects: [c!, b!, a!] }));
    expect(effectsOf(swapped).map((e) => e.id)).toEqual(['2', '1', '0']);
    sameTexts(strings(q), strings(swapped));
    expect(Object.keys(strings(swapped)).sort()).toEqual(Object.keys(strings(q)).sort());
  });

  it('keeps the id of an effect edited in place', () => {
    const q = base();
    const [a, b, c] = effectsOf(q);
    const r = good(
      updateNote(q, 'n-B', { effects: [a!, b!, { ...c!, text: 'Three, again.' } as Effect] }),
    );
    // in a list without ids the edited effect keeps its position, so no id is written
    expect(effectsOf(r)).toEqual([a, b, text('Three, again.')]);
    const inserted = good(updateNote(q, 'n-B', { effects: [text('New.'), a!, b!, c!] }));
    const edited = effectsOf(inserted).map((e, i) => (i === 3 ? { ...e, text: 'Changed.' } : e));
    const r2 = good(updateNote(inserted, 'n-B', { effects: edited as Effect[] }));
    expect(effectsOf(r2)[3]).toEqual({ id: '2', type: 'showText', text: 'Changed.' });
  });

  it('gives a copy of an effect a fresh id', () => {
    const q = base();
    const keyed = good(updateNote(q, 'n-B', { effects: [text('New.'), ...effectsOf(q)] }));
    const [n0] = effectsOf(keyed);
    const r = good(updateNote(keyed, 'n-B', { effects: [...effectsOf(keyed), n0!] }));
    expect(effectsOf(r).map((e) => e.id)).toEqual(['e1', '0', '1', '2', 'e2']);
  });

  it('writes no ids again when every id is its position', () => {
    const q = base();
    const keyed = good(updateNote(q, 'n-B', { effects: [...effectsOf(q), text('Four.')] }));
    expect(effectsOf(keyed).map((e) => e.id)).toEqual(['0', '1', '2', 'e1']);
    const back = good(updateNote(keyed, 'n-B', { effects: effectsOf(keyed).slice(0, 3) }));
    expect(note(back)).toEqual(note(q));
  });

  it('keys choice options and their effects the same way', () => {
    const q = base();
    const [a, b, c] = effectsOf(q);
    if (b!.type !== 'promptChoice') throw new Error('not a choice');
    const opts = [{ label: 'Maybe', effects: [] }, ...b!.options];
    const r = good(updateNote(q, 'n-B', { effects: [a!, { ...b!, options: opts }, c!] }));
    const ch = effectsOf(r)[1]!;
    if (ch.type !== 'promptChoice') throw new Error('not a choice');
    expect(ch.id).toBeUndefined();
    expect(ch.options.map((o) => o.id)).toEqual(['o1', '0', '1']);
    sameTexts(strings(q), strings(r));
    expect(strings(r)).toMatchObject({
      'quest:user-ids:notes.n-B.effects.1.options.o1.label': 'Maybe',
      'quest:user-ids:notes.n-B.effects.1.options.0.label': 'Yes',
      'quest:user-ids:notes.n-B.effects.1.options.0.effects.0.text': 'Yes said',
    });
    // an effect added inside an answer, in front
    const inner = ch.options.map((o, i) =>
      i === 1 ? { ...o, effects: [text('First.'), ...o.effects] } : o,
    );
    const r2 = good(updateNote(r, 'n-B', { effects: [a!, { ...ch, options: inner }, c!] }));
    const ch2 = effectsOf(r2)[1]!;
    if (ch2.type !== 'promptChoice') throw new Error('not a choice');
    expect(ch2.options[1]!.effects.map((e) => e.id)).toEqual(['e1', '0']);
    sameTexts(strings(r), strings(r2));
  });

  it('lets a translation made for the quest without ids find its texts after edits', () => {
    const q = base();
    const es = {
      'quest:user-ids:notes.n-B.effects.0.text': 'Uno.',
      'quest:user-ids:notes.n-B.effects.1.options.1.label': 'No (es)',
      'quest:user-ids:notes.n-B.effects.2.text': 'Tres.',
      'quest:user-ids:monsters.m1.traits.2': 'Malo.',
    };
    const [a, b, c] = effectsOf(q);
    let r = good(updateNote(q, 'n-B', { effects: [text('New.'), c!, b!] }));
    r = good(updateMonster(r, 'm1', { traits: ['Fast.', 'Mean.', 'Slow.'] }));
    void a;
    const out = translateQuest(r, es);
    expect(effectsOf(out).map((e) => (e.type === 'showText' ? e.text : e.type))).toEqual([
      'New.',
      'Tres.',
      'promptChoice',
    ]);
    const ch = effectsOf(out)[2]!;
    expect(ch.type === 'promptChoice' && ch.options.map((o) => o.label)).toEqual([
      'Yes',
      'No (es)',
    ]);
    expect(out.monsters.find((m) => m.id === 'm1')!.traits).toEqual(['Fast.', 'Malo.', 'Slow.']);
  });

  it('keeps the ids through export and import', () => {
    const q = base();
    const r = good(updateNote(q, 'n-B', { effects: [text('New.'), ...effectsOf(q)] }));
    const m = good(updateMonster(r, 'm1', { traits: ['New.', 'Slow.', 'Loud.', 'Mean.'] }));
    const back = importQuest(exportQuest(m));
    expect(back.ok ? [] : back.errors).toEqual([]);
    if (!back.ok) return;
    expect(note(back.quest)).toEqual(note(m));
    expect(back.quest.monsters.find((x) => x.id === 'm1')).toEqual(
      m.monsters.find((x) => x.id === 'm1'),
    );
    expect(strings(back.quest)).toEqual(strings(m));
  });
});

describe('trait ids', () => {
  const m1 = (q: Quest): MonsterDef => q.monsters.find((m) => m.id === 'm1')!;
  it('keeps the keys of the other traits on insert, remove and edit', () => {
    const q = base();
    const front = good(updateMonster(q, 'm1', { traits: ['New.', 'Slow.', 'Loud.', 'Mean.'] }));
    expect(m1(front).traitIds).toEqual(['t1', '0', '1', '2']);
    sameTexts(strings(q), strings(front));
    expect(strings(front)['quest:user-ids:monsters.m1.traits.t1']).toBe('New.');

    const removed = good(updateMonster(q, 'm1', { traits: ['Slow.', 'Mean.'] }));
    expect(m1(removed).traitIds).toEqual(['0', '2']);
    sameTexts(strings(q), strings(removed));

    // a line changed in place keeps its id; the list is back to positions, so no ids are written
    const edited = good(updateMonster(q, 'm1', { traits: ['Slow.', 'Very loud.', 'Mean.'] }));
    expect(m1(edited).traitIds).toBeUndefined();
    const edited2 = good(
      updateMonster(front, 'm1', { traits: ['New.', 'Slow.', 'Quiet.', 'Mean.'] }),
    );
    expect(m1(edited2).traitIds).toEqual(['t1', '0', '1', '2']);
  });
  it('writes nothing new when the traits do not change, and drops the ids with the traits', () => {
    const q = base();
    expect(m1(good(updateMonster(q, 'm1', { traits: ['Slow.', 'Loud.', 'Mean.'] })))).toEqual(
      m1(q),
    );
    const front = good(updateMonster(q, 'm1', { traits: ['New.', 'Slow.'] }));
    expect(m1(front).traitIds).toEqual(['t1', '0']);
    const none = good(updateMonster(front, 'm1', { traits: null }));
    expect(m1(none).traits).toBeUndefined();
    expect(m1(none).traitIds).toBeUndefined();
  });
  it('refuses trait ids that do not match the traits', () => {
    expect(() =>
      testQuest({
        monsters: [
          { id: 'm1', type: 'goblin', cell: [10, 1], traits: ['A.'], traitIds: ['a', 'b'] },
        ],
      }),
    ).toThrow(/traitIds/);
  });
});

describe('bundled quests', () => {
  it('have no text ids, so their keys are the positional keys of before', () => {
    for (const q of bundled) {
      expect(JSON.stringify(q), q.id).not.toMatch(/"traitIds"/);
      const ids: string[] = [];
      const walk = (list: readonly Effect[]) => {
        for (const e of list) {
          if (e.id !== undefined) ids.push(e.id);
          if (e.type === 'promptChoice')
            for (const o of e.options) {
              if (o.id !== undefined) ids.push(o.id);
              walk(o.effects);
            }
        }
      };
      for (const n of q.notes) walk(n.effects);
      expect(ids, q.id).toEqual([]);
    }
  });

  /** Every effect list and every option list of every note, changed by `edit`. */
  function editAll(q: Quest, edit: <T>(list: readonly T[], kind: 'effects' | 'options') => T[]) {
    const deep = (list: readonly Effect[]): Effect[] =>
      edit(list, 'effects').map((e) =>
        e.type === 'promptChoice'
          ? {
              ...e,
              options: edit(e.options, 'options').map((o) => ({ ...o, effects: deep(o.effects) })),
            }
          : e,
      );
    const c = effectCounter(q);
    return {
      ...q,
      notes: q.notes.map((n) => ({ ...n, effects: fixEffects(n.effects, deep(n.effects), c) })),
    };
  }

  it('keep the key of every text when nothing changes, and when items go in front', () => {
    for (const q of bundled) {
      expect(editAll(q, (l) => [...l]).notes, q.id).toEqual(q.notes);
      const before = strings(q);
      const added = editAll(q, (l, kind) => [
        (kind === 'effects' ? text('Added.') : { label: 'Added', effects: [] }) as (typeof l)[0],
        ...l,
      ]);
      const after = strings(added);
      for (const [k, v] of Object.entries(before)) expect(after[k], k).toBe(v);
      expect(parseQuest(added).id).toBe(q.id);
    }
  });

  it('keep the key of every other text when the first item of a list is removed', () => {
    for (const q of bundled) {
      const before = strings(q);
      const after = strings(editAll(q, (l) => l.slice(1)));
      sameTexts(before, after);
      for (const k of Object.keys(after)) expect(before, k).toHaveProperty([k]);
    }
  });

  it('keep the key of every trait when a trait goes in front', () => {
    for (const q of bundled) {
      const before = strings(q);
      const withTraits = (ms: MonsterDef[]) =>
        ms.map((m) => {
          if (!m.traits?.length) return m;
          const traits = ['Added.', ...m.traits];
          const traitIds = fixTraits(q, m, traits);
          return traitIds ? { ...m, traits, traitIds } : { ...m, traits };
        });
      const added: Quest = {
        ...q,
        monsters: withTraits(q.monsters),
        ...(q.maps
          ? { maps: q.maps.map((mp) => ({ ...mp, monsters: withTraits(mp.monsters) })) }
          : {}),
      };
      const after = strings(added);
      for (const [k, v] of Object.entries(before)) expect(after[k], k).toBe(v);
      expect(parseQuest(added).id).toBe(q.id);
    }
  });
});
