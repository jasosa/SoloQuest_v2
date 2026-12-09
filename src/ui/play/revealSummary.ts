import { furnitureName } from '../board/furnitureNames';
import type { Fx } from '../store/gameStore';
import { t } from '../../i18n/t';
import { MONSTER_NAMES } from '../../engine/data/monsters';

/** English plural of a short noun: mummy to mummies, torch to torches, orc to orcs. */
export function plural(word: string): string {
  if (/[^aeiou]y$/i.test(word)) return word.slice(0, -1) + 'ies';
  if (/(s|x|z|ch|sh)$/i.test(word)) return word + 'es';
  return word + 's';
}

/**
 * The text of the "what changed" line: what the last event showed, from the engine's `revealDiff`
 * (carried in `fx.diff`). Monsters, furniture and doors only: traps stay "?" and notes have their own
 * sheet. Returns null when there is nothing to say (the strip is not drawn).
 */
export function revealSummary(fx: Fx | null): string | null {
  if (!fx) return null;
  const { monsters, furniture, doors } = fx.diff;
  const parts: string[] = [];
  for (const m of monsters) {
    // A group is keyed by type, so its name is the first monster's: use the type name for several.
    parts.push(
      m.count > 1 ? `${m.count} ${plural(MONSTER_NAMES[m.type])}` : `${m.count} ${m.name}`,
    );
  }
  for (const f of furniture) {
    const name = furnitureName(f.type).toLowerCase();
    parts.push(
      f.count > 1 ? `${f.count} ${plural(name)}` : `${/^[aeiou]/.test(name) ? 'an' : 'a'} ${name}`,
    );
  }
  if (doors.length > 0)
    parts.push(
      doors.length > 1 ? `${doors.length} doors` : t('play.revealSummary.aDoor', 'a door'),
    );
  if (parts.length === 0) return null;
  return t('play.revealSummary.revealed', 'Revealed: {list}', { list: parts.join(', ') });
}
