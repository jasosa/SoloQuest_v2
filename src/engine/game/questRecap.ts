/**
 * The recap at the end of a quest: what the players found. A pure selector over the level and the
 * game state. It counts only things that were shown to the players or that the app already tracks
 * (kills, deaths, objectives, the turn). It never reads quest data that was not found: no secret
 * door that stayed hidden, no note that did not fire, no unseen monster, no treasure.
 *
 * Multi-map quests: the counts add up the maps, where the state keeps them. Rooms entered counts
 * the rooms revealed on the map the heroes are on (earlier maps do not keep their fog).
 */
import { activeLevel, type Level } from '../board/level';
import { MONSTER_NAMES } from '../data/monsters';
import type { MonsterType } from '../quest/schema';
import { firstMapId } from '../quest/maps';
import type { GameState } from './state';
import { journal, objectivesStatus, type ObjectiveStatus } from './noteView';
import { wandererDef } from './roster';

export interface SlainGroup {
  readonly type: MonsterType;
  /** The core name of the type (a quest enemy keeps its type here). */
  readonly name: string;
  readonly count: number;
}

export interface QuestRecap {
  /** Rooms revealed on the current map (corridors do not count). */
  readonly roomsEntered: number;
  /** Monsters slain, by type, most first, then by type name. A monster that escaped or was freed is not slain. */
  readonly slain: readonly SlainGroup[];
  readonly slainTotal: number;
  /** Secret doors the players found by a search or a note. */
  readonly secretDoorsFound: number;
  /** Rooms where at least one hero searched for treasure. */
  readonly treasureRoomsSearched: number;
  /** Notes that were read (a note with no text is not counted). */
  readonly notesRead: number;
  /** The Zargon turn the quest ended or stands at. */
  readonly turns: number;
  /** Heroes that died, in order (decision 32). */
  readonly heroesDied: readonly string[];
  readonly objectives: readonly ObjectiveStatus[];
  readonly goalDone: boolean;
  /** How the quest ended, or undefined while it goes on. */
  readonly outcome: 'stairs' | 'fell' | 'ending' | undefined;
}

/** The levels of a quest: every map of a multi-map quest, or the level itself. */
function allLevels(root: Level): Level[] {
  return root.maps ? [...root.maps.values()] : [root];
}

export function questRecap(root: Level, state: GameState): QuestRecap {
  const level = activeLevel(root, state);
  const levels = allLevels(root);

  // Slain monsters: quest monsters by their type, wanderers and added monsters by theirs.
  const types = new Map<string, MonsterType>();
  for (const l of levels) for (const m of l.quest.monsters) types.set(m.id, m.type);
  for (const [id, w] of Object.entries(state.wanderers))
    types.set(id, wandererDef(level, w, id).type);
  const counts = new Map<MonsterType, number>();
  for (const [id, rec] of Object.entries(state.monsters)) {
    const type = types.get(id);
    if (rec.dead && type !== undefined) counts.set(type, (counts.get(type) ?? 0) + 1);
  }
  const slain = [...counts]
    .map(([type, count]) => ({ type, name: MONSTER_NAMES[type], count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  // Secret doors that are seen: found by a search or a note, on any map.
  const found = new Set<string>();
  for (const l of levels)
    for (const id of state.seenDoors) if (l.doors.get(id)?.kind === 'secret') found.add(id);

  // Treasure searches: this map, plus what the other maps kept.
  const here = state.map ?? firstMapId(root.quest);
  let treasure = Object.values(state.treasureSearched).filter((h) => h.length > 0).length;
  for (const [map, memory] of Object.entries(state.mapMemory))
    if (map !== here)
      treasure += Object.values(memory.treasureSearched).filter((h) => h.length > 0).length;

  const objectives = objectivesStatus(level, state);
  return {
    roomsEntered: [...state.revealedRooms].filter((r) => r !== 'C').length,
    slain,
    slainTotal: slain.reduce((n, g) => n + g.count, 0),
    secretDoorsFound: found.size,
    treasureRoomsSearched: treasure,
    notesRead: journal(level, state).length,
    turns: state.turn,
    heroesDied: [...state.deadHeroes],
    objectives: objectives.items,
    goalDone: objectives.goalDone,
    outcome: state.ended?.outcome,
  };
}
