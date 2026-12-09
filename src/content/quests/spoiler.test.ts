/**
 * Spoiler test: right after the start of every bundled quest (and after the start door, for a
 * quest that begins outside an entry door), the player view holds no secret.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { activeLevel, buildLevel, type Level } from '../../engine/board/level';
import { applyCoreFile, parseCoreFile } from '../../engine/data/coreFile';
import type { GameEvent } from '../../engine/game/events';
import { lookHintCells } from '../../engine/game/hints';
import { playerView, revealDiff } from '../../engine/game/playerView';
import { reduce, startGame } from '../../engine/game/reducer';
import { parseQuest } from '../../engine/quest/loader';
import type { GameState } from '../../engine/game/state';
import type { Effect, Quest } from '../../engine/quest/schema';

applyCoreFile(
  parseCoreFile(
    JSON.parse(readFileSync(resolve(import.meta.dirname, '../library/frozen-horror.json'), 'utf8')),
  )!,
);

const files = readdirSync(import.meta.dirname).filter((f) => /^(q|fh)\d\d-.*\.json$/.test(f));

/** Most events one walk may use. */
const MAX_STEPS = 60;

/** Every text an effect can show the players. */
function effectTexts(e: Effect): string[] {
  if (e.type === 'showText' || e.type === 'giveItem') return [e.text];
  if (e.type === 'promptChoice') return [e.text, ...e.options.map((o) => o.label)];
  return [];
}

/** The rules for one state of one quest. */
function checkState(quest: Quest, level: Level, state: GameState, label: string): void {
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
      expect(json.includes(JSON.stringify(t).slice(1, -1)), `${label} note text: ${t}`).toBe(false);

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

/** The diff lists only what the player view shows, and no kind of a trap. */
function checkDiff(level: Level, prev: GameState, next: GameState, label: string): void {
  const d = revealDiff(level, prev, next);
  const view = playerView(level, next);
  const monsters = new Set(view.monsters.map((m) => m.id));
  const furniture = new Set(view.furniture.map((f) => f.id));
  const traps = new Set(view.traps.map((t) => t.id));
  const doors = new Set(view.doors.map((x) => x.id));
  for (const g of d.monsters)
    for (const id of g.ids) expect(monsters.has(id), `${label} diff monster ${id}`).toBe(true);
  for (const g of d.furniture)
    for (const id of g.ids) expect(furniture.has(id), `${label} diff furniture ${id}`).toBe(true);
  for (const id of d.traps) expect(traps.has(id), `${label} diff trap ${id}`).toBe(true);
  for (const id of d.doors) {
    expect(doors.has(id), `${label} diff door ${id}`).toBe(true);
    expect(level.doors.get(id)?.kind, `${label} diff door ${id}`).not.toBe('secret');
  }
  expect(JSON.stringify(d), label).not.toContain('"kind"');
  expect(d.newSquares).toBe(d.cells.length);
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
      for (const state of states) checkState(quest, level, state, 'start');
    });

    it(`${file}: every event of a walk shows only what is seen`, () => {
      const quest = parseQuest(
        JSON.parse(readFileSync(resolve(import.meta.dirname, file), 'utf8')),
      );
      const level = buildLevel(quest);
      let state = startGame(level, 1).state;
      checkState(quest, level, state, 'start');
      const looked = new Set<string>();
      const failed = new Set<string>();
      for (let step = 0; step < MAX_STEPS; step++) {
        const door = [...state.seenDoors].find(
          (d) => !state.openDoors.has(d) && !failed.has(`${state.map}:${d}`),
        );
        let event: GameEvent | undefined;
        if (door) event = { type: 'OPEN_DOOR', door };
        else {
          const cell = lookHintCells(activeLevel(level, state), state).find(
            (c) => !looked.has(`${state.map}:${c[0]},${c[1]}`),
          );
          if (cell) {
            looked.add(`${state.map}:${cell[0]},${cell[1]}`);
            event = { type: 'LOOK_FROM', cell };
          }
        }
        if (!event) break;
        let next: GameState;
        try {
          next = reduce(level, state, event).state;
        } catch {
          if (event.type === 'OPEN_DOOR') failed.add(`${state.map}:${event.door}`);
          continue;
        }
        const label = `${event.type} ${JSON.stringify(event)}`;
        checkState(quest, level, next, label);
        checkDiff(level, state, next, label);
        state = next;
      }
      // The walk must reach past the start (a quest with no door in view would prove nothing).
      expect(state.openDoors.size + looked.size, 'walk did something').toBeGreaterThan(0);
    });
  }
});
