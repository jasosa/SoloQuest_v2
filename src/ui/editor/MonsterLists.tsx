import { useState } from 'react';
import { useStore } from 'zustand';
import {
  abilityChanged,
  addAbility,
  addLibraryAbilityToMonster,
  addLibrarySpellToMonster,
  addSpell,
  setMonsterEnemyFromLibrary,
  carrierType,
  enemyDiffersFromLibrary,
  originOf,
  spellChanged,
  updateEnemyFromLibrary,
  updateMonster,
} from '../../engine/editor';
import { useLibrary } from '../designer/LibraryContext';
import { abilityLookup } from '../../engine/data/abilities';
import { spellLookup, spellQuestions } from '../../engine/data/spells';
import type { MonsterDef } from '../../engine/quest/schema';
import type { EditorStore } from './editorStore';
import { t } from '../../i18n/t';

const LIMITS = [
  { n: 1, label: 'Once in the quest' },
  { n: 2, label: 'Twice' },
  { n: 3, label: '3 times' },
  { n: 4, label: '4 times' },
  { n: 5, label: '5 times' },
];

/** Where a spell is offered on Zargon's turn: at random, or in a fixed place. */
const PLACES = [
  { n: 0, label: 'Offered at random' },
  { n: 1, label: 'Offered first' },
  { n: 2, label: 'Offered second' },
  { n: 3, label: 'Offered third' },
  { n: 4, label: 'Offered fourth' },
  { n: 5, label: 'Offered fifth' },
];

type Patch = Parameters<typeof updateMonster>[2];

/**
 * The abilities of a monster (decision 70): one row per ability with its text and Remove, a
 * dropdown with Add, and "New ability…" that makes one and opens its popup. No chips.
 */
export function MonsterAbilities({ store, monster }: { store: EditorStore; monster: MonsterDef }) {
  const { quest } = useStore(store);
  const st = store.getState();
  const [pick, setPick] = useState('');
  const lib = useLibrary();
  const lookup = abilityLookup(quest);
  const mine = monster.abilities ?? [];
  const patch = (p: Patch) => st.editMonster((q) => updateMonster(q, monster.id, p));
  // an ability of an expansion that is switched off is not offered, unless the quest has it already
  const ownIds = new Set(quest.abilityDefs.map((a) => a.id));
  const free = [...lookup.values()].filter(
    (a) => !mine.includes(a.id) && (ownIds.has(a.id) || lib.isShown('ability', a.id)),
  );
  // library abilities the quest does not have yet (a copy is made when one is added)
  const fromLib = lib.addable.abilities.filter((a) => !lookup.has(a.id) || abilityChanged(a));

  return (
    <section data-testid="monster-abilities">
      <div className="lbl">{t('editor.MonsterLists.abilities', 'Abilities')}</div>
      <ul className="fr-items">
        {mine.map((id) => {
          const a = lookup.get(id);
          const own = quest.abilityDefs.some((x) => x.id === id);
          return (
            <li key={id} data-ability={id}>
              <b>{a?.name ?? id}</b>
              <p>{a?.text ?? t('editor.MonsterLists.unknownAbility', 'Unknown ability.')}</p>
              <button
                className="x"
                aria-label={t('editor.MonsterLists.remove2', 'Remove {v1}', { v1: a?.name ?? id })}
                onClick={() => patch({ abilities: mine.filter((x) => x !== id) })}
              >
                {t('editor.MonsterLists.remove', 'Remove')}
              </button>
              {own && (
                <button className="lnk" onClick={() => st.setAbilityId(id)}>
                  {t('editor.MonsterLists.editTheAbility', 'Edit the ability…')}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <div className="fr-addrow">
        <select
          className="fr-sel"
          aria-label={t('editor.MonsterLists.addAnAbility', 'Add an ability')}
          value={pick}
          onChange={(e) => setPick(e.target.value)}
        >
          <option value="">{t('editor.MonsterLists.addAnAbility2', 'Add an ability…')}</option>
          {free.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
          {fromLib.length > 0 && (
            <optgroup label={t('editor.MonsterLists.fromTheLibrary', 'From the library')}>
              {fromLib.map((a) => (
                <option key={a.id} value={`lib:${a.id}`}>
                  {a.name}
                </option>
              ))}
            </optgroup>
          )}
        </select>
        <button
          className="btn"
          disabled={pick === ''}
          onClick={() => {
            if (pick.startsWith('lib:')) {
              const def = lib.abilities.find((a) => a.id === pick.slice(4));
              if (def && st.editMonster((q) => addLibraryAbilityToMonster(q, monster.id, def)))
                setPick('');
              return;
            }
            if (patch({ abilities: [...mine, pick] })) setPick('');
          }}
        >
          {t('editor.MonsterLists.add', 'Add')}
        </button>
        <button
          className="btn alt"
          onClick={() => {
            if (
              !st.editMonster((q) =>
                addAbility(q, { name: 'New ability', text: 'Write what it does.' }),
              )
            )
              return;
            const made = store.getState().quest.abilityDefs.at(-1);
            if (!made) return;
            patch({ abilities: [...mine, made.id] });
            st.setAbilityId(made.id);
          }}
        >
          {t('editor.MonsterLists.newAbility', 'New ability…')}
        </button>
      </div>
    </section>
  );
}

/**
 * The spells of a monster: one row per spell with its situations, a cast limit (how many times
 * it is listed) and Remove, a dropdown with Add, and "New spell…". No chips.
 */
export function MonsterSpells({ store, monster }: { store: EditorStore; monster: MonsterDef }) {
  const { quest } = useStore(store);
  const st = store.getState();
  const [pick, setPick] = useState('');
  const lib = useLibrary();
  const lookup = spellLookup(quest);
  const list = monster.spells ?? [];
  const ids = [...new Set(list)];
  const count = (id: string) => list.filter((x) => x === id).length;
  const patch = (p: Patch) => st.editMonster((q) => updateMonster(q, monster.id, p));
  /** The spell list for these counts, in the order of first appearance. */
  const build = (counts: Map<string, number>) =>
    [...counts].flatMap(([id, n]) => Array<string>(n).fill(id));
  const withCount = (id: string, n: number) => {
    const m = new Map(ids.map((x) => [x, count(x)] as const));
    if (n <= 0) m.delete(id);
    else m.set(id, n);
    const next = build(m);
    // a spell limit without spells is refused: drop it with the last spell
    patch(next.length === 0 ? { spells: null, spellLimit: null } : { spells: next });
  };
  const ownSpells = new Set(quest.spellDefs.map((s) => s.id));
  const free = [...lookup.values()].filter(
    (s) => !ids.includes(s.id) && (ownSpells.has(s.id) || lib.isShown('spell', s.id)),
  );
  const fromLib = lib.addable.spells.filter((s) => !lookup.has(s.id) || spellChanged(s));

  return (
    <section data-testid="monster-spells">
      <div className="lbl">{t('editor.MonsterLists.spells', 'Spells')}</div>
      <ul className="fr-items">
        {ids.map((id) => {
          const sp = lookup.get(id);
          const own = quest.spellDefs.some((x) => x.id === id);
          return (
            <li key={id} data-spell={id}>
              <b>{sp?.name ?? id}</b>
              <p>
                {sp
                  ? spellQuestions(sp).join(' · ')
                  : t('editor.MonsterLists.unknownSpell', 'Unknown spell.')}
              </p>
              <button
                className="x"
                aria-label={t('editor.MonsterLists.remove2', 'Remove {v1}', { v1: sp?.name ?? id })}
                onClick={() => withCount(id, 0)}
              >
                {t('editor.MonsterLists.remove', 'Remove')}
              </button>
              <div className="ctl">
                <select
                  className="fr-sel"
                  aria-label={`${sp?.name ?? id} order`}
                  value={String(monster.spellOrder?.[id] ?? 0)}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    const order = { ...monster.spellOrder };
                    if (n === 0) delete order[id];
                    else order[id] = n;
                    patch({ spellOrder: order });
                  }}
                >
                  {PLACES.map((l) => (
                    <option key={l.n} value={l.n}>
                      {l.label}
                    </option>
                  ))}
                </select>
                <select
                  className="fr-sel"
                  aria-label={`${sp?.name ?? id} cast limit`}
                  value={String(count(id))}
                  onChange={(e) => withCount(id, Number(e.target.value))}
                >
                  {LIMITS.map((l) => (
                    <option key={l.n} value={l.n}>
                      {l.label}
                    </option>
                  ))}
                </select>
                {own && (
                  <button className="lnk" onClick={() => st.setSpellId(id)}>
                    {t('editor.MonsterLists.editTheSpell', 'Edit the spell…')}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <div className="fr-addrow">
        <select
          className="fr-sel"
          aria-label={t('editor.MonsterLists.addASpell', 'Add a spell')}
          value={pick}
          onChange={(e) => setPick(e.target.value)}
        >
          <option value="">{t('editor.MonsterLists.addASpell2', 'Add a spell…')}</option>
          {free.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
          {fromLib.length > 0 && (
            <optgroup label={t('editor.MonsterLists.fromTheLibrary', 'From the library')}>
              {fromLib.map((s) => (
                <option key={s.id} value={`lib:${s.id}`}>
                  {s.name}
                </option>
              ))}
            </optgroup>
          )}
        </select>
        <button
          className="btn"
          disabled={pick === ''}
          onClick={() => {
            if (pick.startsWith('lib:')) {
              const def = lib.spells.find((s) => s.id === pick.slice(4));
              if (def && st.editMonster((q) => addLibrarySpellToMonster(q, monster.id, def)))
                setPick('');
              return;
            }
            if (patch({ spells: [...list, pick] })) setPick('');
          }}
        >
          {t('editor.MonsterLists.add', 'Add')}
        </button>
        <button
          className="btn alt"
          onClick={() => {
            if (!st.editMonster((q) => addSpell(q, { name: 'New spell', tags: ['any'] }))) return;
            const made = store.getState().quest.spellDefs.at(-1);
            if (!made) return;
            patch({ spells: [...list, made.id] });
            st.setSpellId(made.id);
          }}
        >
          {t('editor.MonsterLists.newSpell', 'New spell…')}
        </button>
      </div>
      <button
        type="button"
        role="switch"
        className="fr-tog"
        aria-checked={monster.spellLimit === 'onePerTurn'}
        disabled={list.length === 0}
        onClick={() => patch({ spellLimit: monster.spellLimit ? null : 'onePerTurn' })}
      >
        <i />
        {t('editor.MonsterLists.oneSpellEachTurn', 'One spell each turn')}
      </button>
    </section>
  );
}

/**
 * The enemy of a monster (decision 70): none (the plain type), an enemy the quest already has, or
 * one from the library (copied into the quest). An enemy gives the name, stats, abilities, spells,
 * letter and picture as defaults; the monster's own fields win.
 */
export function MonsterEnemy({ store, monster }: { store: EditorStore; monster: MonsterDef }) {
  const { quest } = useStore(store);
  const st = store.getState();
  const lib = useLibrary();
  // a library enemy the quest has a copy of (under any id) is not offered again
  const mine = new Set(quest.enemyDefs.map((e) => originOf(e)));
  const fromLib = lib.addable.enemies.filter((e) => !mine.has(e.id));
  const current = quest.enemyDefs.find((e) => e.id === monster.enemy);
  const libraryVersion = current && lib.enemies.find((e) => e.id === originOf(current));

  return (
    <section data-testid="monster-enemy">
      <label className="ed-field">
        {t('editor.MonsterLists.enemy', 'Enemy')}
        <select
          className="fr-sel"
          aria-label={t('editor.MonsterLists.enemy', 'Enemy')}
          value={monster.enemy ?? ''}
          onChange={(e) => {
            const v = e.target.value;
            if (v.startsWith('lib:')) {
              const def = lib.enemies.find((x) => x.id === v.slice(4));
              if (def)
                st.editMonster((q) =>
                  setMonsterEnemyFromLibrary(q, monster.id, def, {
                    abilities: lib.abilities,
                    spells: lib.spells,
                  }),
                );
              return;
            }
            const def = quest.enemyDefs.find((x) => x.id === v);
            st.editMonster((q) =>
              updateMonster(
                q,
                monster.id,
                def ? { enemy: v, type: carrierType(def) } : { enemy: null },
              ),
            );
          }}
        >
          <option value="">
            {t('editor.MonsterLists.noneThePlainType', 'None (the plain type)')}
          </option>
          {quest.enemyDefs.map((e) => (
            <option key={e.id} value={e.id}>
              {e.name}
            </option>
          ))}
          {fromLib.length > 0 && (
            <optgroup label={t('editor.MonsterLists.fromTheLibrary', 'From the library')}>
              {fromLib.map((e) => (
                <option key={e.id} value={`lib:${e.id}`}>
                  {e.name}
                </option>
              ))}
            </optgroup>
          )}
        </select>
      </label>
      {current && libraryVersion && enemyDiffersFromLibrary(quest, libraryVersion, current.id) && (
        <>
          <p className="ed-note" data-testid="enemy-newer">
            {t(
              'editor.MonsterLists.theLibraryHasA',
              'The library has a different version of {name} (its stats, abilities or spells changed). This quest keeps its own copy until you update it.',
              { name: current.name },
            )}
          </p>
          <button
            className="btn alt"
            onClick={() =>
              st.apply((q) =>
                updateEnemyFromLibrary(
                  q,
                  libraryVersion,
                  { abilities: lib.abilities, spells: lib.spells },
                  current.id,
                ),
              )
            }
          >
            {t('editor.MonsterLists.updateFromTheLibrary', 'Update from the library')}
          </button>
        </>
      )}
      {current && (
        <p className="ed-note">
          {t(
            'editor.MonsterLists.letterEditEnemiesIn',
            '{name}: letter {v1}{v2}. Edit enemies in the Library.',
            {
              name: current.name,
              v1: current.letter ?? 'of its type',
              v2: current.image ? ', has a picture' : ', no picture',
            },
          )}
        </p>
      )}
    </section>
  );
}
