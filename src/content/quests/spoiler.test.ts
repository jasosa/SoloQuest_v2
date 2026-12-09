/**
 * Spoiler test: right after the start of every bundled quest (and after the start door, for a
 * quest that begins outside an entry door), the player view holds no secret.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { areaAt } from '../../engine/board/board';
import { activeLevel, keyOf, buildLevel, type Level } from '../../engine/board/level';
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
const MAX_STEPS = 400;

/** Every text an effect can show the players. */
function effectTexts(e: Effect): string[] {
  if (e.type === 'showText' || e.type === 'giveItem') return [e.text];
  if (e.type === 'promptChoice') return [e.text, ...e.options.map((o) => o.label)];
  return [];
}

const textCache = new WeakMap<object, string[]>();

/** Every text one note can show, including the options of its choices. */
function noteTexts(n: Quest['notes'][number]): string[] {
  let texts = textCache.get(n);
  if (texts) return texts;
  const out: string[] = [];
  const walk = (list: readonly Effect[]) => {
    for (const e of list) {
      out.push(...effectTexts(e));
      if (e.type === 'promptChoice') e.options.forEach((o) => walk(o.effects));
    }
  };
  walk(n.effects);
  texts = out;
  textCache.set(n, texts);
  return texts;
}

/** The rules for one state of one quest. */
function checkState(
  quest: Quest,
  level: Level,
  state: GameState,
  label: string,
  found: ReadonlySet<string> = new Set(),
  searched: ReadonlySet<string> = new Set(),
): void {
  const view = playerView(level, state);
  const json = JSON.stringify(view);

  // Texts of notes that did not fire, unless a fired note shows the same words.
  const fired = new Set(state.notesFired);
  const shown = new Set<string>();
  const waiting = new Set<string>();
  for (const n of quest.notes)
    for (const t of noteTexts(n)) (fired.has(n.id) ? shown : waiting).add(t);
  for (const t of waiting)
    if (!shown.has(t) && t.length >= 8)
      expect(json.includes(JSON.stringify(t).slice(1, -1)), `${label} note text: ${t}`).toBe(false);

  // Secret doors that were not found.
  // A secret door shows only after a search or a note found it.
  for (const d of view.doors)
    if (!found.has(d.id))
      expect(activeLevel(level, state).doors.get(d.id)?.kind, `door ${d.id}`).not.toBe('secret');
  expect(Object.keys(view.doors[0] ?? {})).not.toContain('kind');

  // Monsters that are hidden or not seen.
  for (const m of view.monsters) {
    const def = quest.monsters.find((x) => x.id === m.id);
    expect(state.seenMonsters.has(m.id), `monster ${m.id}`).toBe(true);
    if (def?.hidden) expect(state.placedMonsterCells[m.id], `hidden ${m.id}`).toBeDefined();
  }

  // Traps: only "?" markers, never the kind of an armed trap.
  for (const t of view.traps) {
    // A sprung or disarmed trap has shown itself: its kind is public. An armed one is a "?".
    if (t.state === 'armed') expect(t.kind, `trap ${t.id}`).toBeUndefined();
  }
  for (const c of view.chests) expect(c.trapFound).toBe(false);

  // Treasure is searched only where the walk searched; rock is never shown as floor.
  for (const room of Object.keys(state.treasureSearched))
    expect(searched.has(room), `${label} treasure room ${room}`).toBe(true);
  const here = activeLevel(level, state);
  for (const k of view.cells) expect(here.rock.has(k), `rock ${k}`).toBe(false);

  // Furniture only from seen rooms.
  for (const f of view.furniture) expect(state.seenFurniture.has(f.id)).toBe(true);
}

/** The diff lists only what the player view shows, and no kind of a trap. */
function checkDiff(
  level: Level,
  prev: GameState,
  next: GameState,
  label: string,
  found: ReadonlySet<string> = new Set(),
): void {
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
    if (!found.has(id))
      expect(activeLevel(level, next).doors.get(id)?.kind, `${label} diff door ${id}`).not.toBe(
        'secret',
      );
  }
  expect(JSON.stringify(d), label).not.toContain('"kind"');
  expect(d.newSquares).toBe(d.cells.length);
}

interface Walked {
  opened: number;
  looked: number;
  searches: number;
  crossings: number;
  entries: number;
  state: GameState;
}

/** The hero that searches in the walk. */
const HERO = 'barbarian';

/**
 * Drives one quest with real events, one at a time, and checks the player view and the reveal diff
 * after each: doors, looks, room and zone entries, secret door and treasure searches, and map
 * crossings. A step that the engine refuses is skipped and never tried again.
 */
function walk(quest: Quest, level: Level): Walked {
  let state = startGame(level, 1).state;
  const found = new Set<string>();
  const searched = new Set<string>();
  checkState(quest, level, state, 'start', found, searched);
  const done = new Set<string>();
  const rounds = new Map<string, number>();
  const out: Walked = { opened: 0, looked: 0, searches: 0, crossings: 0, entries: 0, state };

  /** The next event the walk has not tried. Doors and looks first, then entries, searches, crossings. */
  const next = (): GameEvent | undefined => {
    const here = activeLevel(level, state);
    const tag = (e: GameEvent) =>
      e.type === 'CROSS_MAP' ? JSON.stringify(e) : `${state.map}:${JSON.stringify(e)}`;
    const fresh = (e: GameEvent): GameEvent | undefined => (done.has(tag(e)) ? undefined : e);
    for (const p of state.pendingChoices) {
      const r = rounds.get(p.note) ?? 1;
      const e = fresh({ type: 'CHOOSE', note: p.note, option: r - 1, round: r } as GameEvent);
      if (e) return e;
    }
    for (const d of state.seenDoors) {
      if (state.openDoors.has(d)) continue;
      const e = fresh({ type: 'OPEN_DOOR', door: d });
      if (e) return e;
    }
    for (const cell of lookHintCells(here, state)) {
      const e = fresh({ type: 'LOOK_FROM', cell });
      if (e) return e;
    }
    // The heroes walk on: look from any seen corridor square.
    for (const c of state.seenCells) {
      const cell = c.split(',').map(Number) as [number, number];
      if (areaAt(here.board, cell[0], cell[1]) !== 'C') continue;
      // Only a square next to a corridor square nobody has seen can show something new.
      const edge = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].some(([dx, dy]) => {
        const x = cell[0] + dx!;
        const y = cell[1] + dy!;
        return areaAt(here.board, x, y) === 'C' && !state.seenCells.has(keyOf([x, y]));
      });
      if (!edge) continue;
      const e = fresh({ type: 'LOOK_FROM', cell });
      if (e) return e;
    }
    for (const n of here.quest.notes) {
      let e: GameEvent | undefined;
      if (n.trigger.type === 'areaEntered' && state.revealedRooms.has(n.trigger.area))
        e = fresh({ type: 'AREA_ENTER', area: n.trigger.area });
      if (n.trigger.type === 'zoneEntered') e = fresh({ type: 'ZONE_ENTER', zone: n.trigger.zone });
      if (n.trigger.type === 'manual') {
        // A repeating manual note runs once per option of its choice, so every option is walked.
        const options = n.effects.reduce(
          (m, f) => (f.type === 'promptChoice' ? f.options.length : m),
          1,
        );
        for (let k = 0; k < options && !e; k++)
          e = fresh({ type: 'MANUAL_TRIGGER', note: n.id, ...{ round: k } } as GameEvent);
      }
      if (n.trigger.type === 'squareEntered' && state.seenCells.has(keyOf(n.trigger.cell)))
        e = fresh({ type: 'SQUARE_TRIGGER', cell: n.trigger.cell });
      if (e) return e;
    }
    // Searches where they can matter: a room with a secret door or a treasure note, and the
    // first room seen (a plain room must give nothing away either).
    const secretRooms = new Set(
      here.quest.secretDoors.flatMap((sd) =>
        [sd.a, sd.b].map((c) => areaAt(here.board, c[0], c[1])),
      ),
    );
    const treasureRooms = new Set(
      here.quest.notes.flatMap((n) =>
        n.trigger.type === 'treasureSearch' ? [n.trigger.area] : [],
      ),
    );
    const first = [...state.revealedRooms][0];
    for (const room of state.revealedRooms) {
      const events: GameEvent[] = [];
      if (secretRooms.has(room) || room === first)
        events.push({ type: 'SEARCH_SECRET_DOORS', area: room, override: true });
      if (treasureRooms.has(room) || room === first)
        events.push({ type: 'SEARCH_TREASURE', room, hero: HERO, override: true });
      for (const e of events) {
        const f = fresh(e);
        if (f) return f;
      }
    }
    // Corridor searches only where the quest has a secret door in a corridor (the search is pure).
    const corridorSecrets = here.quest.secretDoors.some(
      (sd) =>
        areaAt(here.board, sd.a[0], sd.a[1]) === 'C' ||
        areaAt(here.board, sd.b[0], sd.b[1]) === 'C',
    );
    for (const c of corridorSecrets ? state.looked : []) {
      const cell = c.split(',').map(Number) as [number, number];
      if (areaAt(here.board, cell[0], cell[1]) !== 'C') continue;
      const e = fresh({ type: 'SEARCH_SECRET_DOORS', cell, override: true });
      if (e) return e;
    }
    for (const t of here.quest.tunnels) {
      for (const from of ['a', 'b'] as const) {
        const e = fresh({ type: 'TUNNEL_USE', tunnel: t.id, from });
        if (e) return e;
      }
    }
    for (const t of state.seenTraps) {
      const e = fresh({ type: 'TRAP_STEP', trap: t });
      if (e) return e;
    }
    for (const l of here.quest.links ?? []) {
      if (l.a.map !== here.quest.mapId && l.b.map !== here.quest.mapId) continue;
      const e = fresh({ type: 'CROSS_MAP', link: l.id });
      if (e) return e;
    }
    return undefined;
  };

  for (let step = 0; step < MAX_STEPS; step++) {
    const event = next();
    if (!event) break;
    done.add(
      event.type === 'CROSS_MAP' ? JSON.stringify(event) : `${state.map}:${JSON.stringify(event)}`,
    );
    if (event.type === 'MANUAL_TRIGGER') rounds.set(event.note, (rounds.get(event.note) ?? 0) + 1);
    let after: GameState;
    try {
      after = reduce(level, state, event).state;
    } catch {
      continue;
    }
    if (event.type === 'SEARCH_TREASURE') searched.add(event.room);
    // Secret doors that became seen: only a search or a fired note may do that.
    const here = activeLevel(level, after);
    for (const d of after.seenDoors)
      if (!state.seenDoors.has(d) && here.doors.get(d)?.kind === 'secret') {
        const byNote = after.notesFired.length > state.notesFired.length;
        expect(
          event.type === 'SEARCH_SECRET_DOORS' || byNote,
          `secret door ${d} by ${event.type}`,
        ).toBe(true);
        found.add(d);
      }
    const label = `${event.type} ${JSON.stringify(event)}`;
    checkState(quest, level, after, label, found, searched);
    checkDiff(level, state, after, label, found);
    if (event.type === 'OPEN_DOOR') out.opened++;
    else if (event.type === 'LOOK_FROM') out.looked++;
    else if (event.type === 'CROSS_MAP') out.crossings++;
    else if (
      ['AREA_ENTER', 'ZONE_ENTER', 'MANUAL_TRIGGER', 'SQUARE_TRIGGER', 'CHOOSE'].includes(
        event.type,
      )
    )
      out.entries++;
    else out.searches++;
    state = after;
  }
  out.state = state;
  return out;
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
      const w = walk(quest, level);
      // The walk must reach past the start (a quest with no door in view would prove nothing).
      expect(w.opened + w.looked, 'walk did something').toBeGreaterThan(0);
    });
  }
});
