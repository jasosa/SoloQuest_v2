import type { QuestRecap } from '../../engine/game/questRecap';
import { t } from '../../i18n/t';
import { plural } from './revealSummary';

/**
 * The plain fact lines of the end card, from the engine's `questRecap`. A line whose number is 0
 * is left out, except Turns. `nameOf` turns a hero id into the name on the table.
 */
export function recapLines(r: QuestRecap, nameOf: (hero: string) => string): string[] {
  const lines: string[] = [t('play.recap.turns', 'Turns {n}', { n: r.turns })];
  if (r.roomsEntered > 0)
    lines.push(t('play.recap.rooms', 'Rooms entered {n}', { n: r.roomsEntered }));
  if (r.slainTotal > 0) {
    const groups = r.slain.map((g) => `${g.count} ${g.count > 1 ? plural(g.name) : g.name}`);
    lines.push(t('play.recap.slain', 'Slain: {list}', { list: groups.join(', ') }));
  }
  if (r.secretDoorsFound > 0)
    lines.push(t('play.recap.secret', 'Secret doors found {n}', { n: r.secretDoorsFound }));
  if (r.treasureRoomsSearched > 0)
    lines.push(
      t('play.recap.treasure', 'Rooms searched for treasure {n}', { n: r.treasureRoomsSearched }),
    );
  if (r.notesRead > 0) lines.push(t('play.recap.notes', 'Notes read {n}', { n: r.notesRead }));
  if (r.heroesDied.length > 0)
    lines.push(
      t('play.recap.fallen', 'Heroes fallen: {names}', {
        names: r.heroesDied.map(nameOf).join(', '),
      }),
    );
  return lines;
}
