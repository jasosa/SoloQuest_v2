/**
 * Where a Designer item is used (the "Used in" panel of decision 70). Pure: it takes the quests
 * to look at. A core enemy is "used" by monsters of its type that have no enemy of their own.
 * A quest copy of the item under another id (`libraryId`, decision 117) counts too, unless
 * `copies` is false (deleting a Core item: a quest with its own copy does not need it).
 */
import type { Quest } from '../quest/schema';

export type UsageKind = 'ability' | 'spell' | 'enemy';

export interface UsageRow {
  readonly quest: string;
  /** Monsters (or enemies, for an ability or spell an enemy lists) that use it. */
  readonly count: number;
}

export function usageOf(
  kind: UsageKind,
  id: string,
  quests: readonly { title: string; quest: Quest }[],
  opts: { copies?: boolean } = {},
): UsageRow[] {
  const rows: UsageRow[] = [];
  for (const { title, quest } of quests) {
    const list =
      kind === 'enemy' ? quest.enemyDefs : kind === 'ability' ? quest.abilityDefs : quest.spellDefs;
    const ids = new Set([
      id,
      ...(opts.copies === false ? [] : list.filter((x) => x.libraryId === id).map((x) => x.id)),
    ]);
    const any = (xs: readonly string[] | undefined) => (xs ?? []).some((x) => ids.has(x));
    let count: number;
    if (kind === 'enemy') {
      count = quest.monsters.filter((m) => (m.enemy ? ids.has(m.enemy) : m.type === id)).length;
    } else if (kind === 'ability') {
      count =
        quest.monsters.filter((m) => any(m.abilities)).length +
        quest.enemyDefs.filter((e) => any(e.abilities)).length;
    } else {
      count =
        quest.monsters.filter((m) => any(m.spells)).length +
        quest.enemyDefs.filter((e) => any(e.spells)).length;
    }
    if (count > 0) rows.push({ quest: title, count });
  }
  return rows;
}
