import type { Level } from '../../engine/board/level';
import type { GameState } from '../../engine/game/state';
import { monstersInPlay } from '../../engine/game/view';
import type { Fx } from '../store/gameStore';
import { t } from '../../i18n/t';

/**
 * The adapter between the play screen and the "what changed" line. The engine's `revealDiff` (V3,
 * engine-dev) will be called from here; until it lands this stub names the monsters the last event
 * showed. The play screen only calls `revealSummary`, so the swap touches this file alone.
 * Returns null when there is nothing to say (the strip is not drawn).
 */
export function revealSummary(level: Level, state: GameState, fx: Fx | null): string | null {
  if (!fx) return null;
  const fresh = new Set(fx.freshMonsters);
  const counts = new Map<string, number>();
  for (const m of monstersInPlay(level, state))
    if (fresh.has(m.id)) counts.set(m.name, (counts.get(m.name) ?? 0) + 1);
  const parts = [...counts].map(([name, n]) => `${n} ${name}${n > 1 ? 's' : ''}`);
  if (parts.length === 0) return null;
  return t('play.revealSummary.revealed', 'Revealed: {list}', { list: parts.join(', ') });
}
