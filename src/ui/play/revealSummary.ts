import { furnitureName } from '../board/furnitureNames';
import type { Fx } from '../store/gameStore';
import { t } from '../../i18n/t';

/**
 * The text of the "what changed" line: what the last event showed, from the engine's `revealDiff`
 * (carried in `fx.diff`). Monsters, furniture and doors only: traps stay "?" and notes have their own
 * sheet. Returns null when there is nothing to say (the strip is not drawn).
 */
export function revealSummary(fx: Fx | null): string | null {
  if (!fx) return null;
  const { monsters, furniture, doors } = fx.diff;
  const parts: string[] = [];
  for (const m of monsters) parts.push(`${m.count} ${m.name}${m.count > 1 ? 's' : ''}`);
  for (const f of furniture) {
    const name = furnitureName(f.type).toLowerCase();
    parts.push(
      f.count > 1 ? `${f.count} ${name}s` : `${/^[aeiou]/.test(name) ? 'an' : 'a'} ${name}`,
    );
  }
  if (doors.length > 0)
    parts.push(
      doors.length > 1 ? `${doors.length} doors` : t('play.revealSummary.aDoor', 'a door'),
    );
  if (parts.length === 0) return null;
  return t('play.revealSummary.revealed', 'Revealed: {list}', { list: parts.join(', ') });
}
