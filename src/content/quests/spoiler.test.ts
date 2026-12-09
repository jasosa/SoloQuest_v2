/**
 * Spoiler test: right after the start of every bundled quest (and after the start door, for a
 * quest that begins outside an entry door), the player view holds no secret.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildLevel } from '../../engine/board/level';
import { applyCoreFile, parseCoreFile } from '../../engine/data/coreFile';
import { playerView } from '../../engine/game/playerView';
import { reduce, startGame } from '../../engine/game/reducer';
import { parseQuest } from '../../engine/quest/loader';
import type { Effect } from '../../engine/quest/schema';

applyCoreFile(
  parseCoreFile(
    JSON.parse(readFileSync(resolve(import.meta.dirname, '../library/frozen-horror.json'), 'utf8')),
  )!,
);

const files = readdirSync(import.meta.dirname).filter((f) => /^(q|fh)\d\d-.*\.json$/.test(f));

/** Every text an effect can show the players. */
function effectTexts(e: Effect): string[] {
  if (e.type === 'showText' || e.type === 'giveItem') return [e.text];
  if (e.type === 'promptChoice') return [e.text, ...e.options.map((o) => o.label)];
  return [];
}

describe('player view keeps secrets', () => {
  it('finds the 14 core quests and the Frozen Horror quests', () => {
    expect(files.filter((f) => f.startsWith('q')).length).toBe(14);
    expect(files.filter((f) => f.startsWith('fh')).length).toBe(10);
  });

  for (const file of files) {
    it(file, () => {
      const quest = parseQuest(
        JSON.parse(readFileSync(resolve(import.meta.dirname, file), 'utf8')),
      );
      const level = buildLevel(quest);
      const started = startGame(level, 1).state;
      const states = [started];
      if (quest.start.door)
        states.push(reduce(level, started, { type: 'OPEN_DOOR', door: quest.start.door }).state);

      for (const state of states) {
        const view = playerView(level, state);
        const json = JSON.stringify(view);

        // Texts of notes that did not fire, unless a fired note shows the same words.
        const fired = new Set(state.notesFired);
        const shown = new Set<string>();
        const waiting = new Set<string>();
        for (const n of quest.notes) {
          const into = fired.has(n.id) ? shown : waiting;
          const walk = (list: readonly Effect[]) => {
            for (const e of list) {
              effectTexts(e).forEach((t) => into.add(t));
              if (e.type === 'promptChoice') e.options.forEach((o) => walk(o.effects));
            }
          };
          walk(n.effects);
        }
        for (const t of waiting)
          if (!shown.has(t) && t.length >= 8)
            expect(json.includes(JSON.stringify(t).slice(1, -1)), `note text: ${t}`).toBe(false);

        // Secret doors that were not found.
        for (const d of view.doors)
          expect(level.doors.get(d.id)?.kind, `door ${d.id}`).not.toBe('secret');
        expect(Object.keys(view.doors[0] ?? {})).not.toContain('kind');

        // Monsters that are hidden or not seen.
        for (const m of view.monsters) {
          const def = quest.monsters.find((x) => x.id === m.id);
          expect(state.seenMonsters.has(m.id), `monster ${m.id}`).toBe(true);
          if (def?.hidden) expect(state.placedMonsterCells[m.id], `hidden ${m.id}`).toBeDefined();
        }

        // Traps: only "?" markers, never the kind of an armed trap.
        for (const t of view.traps) {
          expect(t.state, `trap ${t.id}`).toBe('armed');
          expect(t.kind, `trap ${t.id}`).toBeUndefined();
        }
        for (const c of view.chests) expect(c.trapFound).toBe(false);

        // Treasure was not searched, rock is never shown as floor.
        expect(state.treasureSearched).toEqual({});
        for (const k of view.cells) expect(level.rock.has(k), `rock ${k}`).toBe(false);

        // Furniture only from seen rooms.
        for (const f of view.furniture) expect(state.seenFurniture.has(f.id)).toBe(true);
      }
    });
  }
});
