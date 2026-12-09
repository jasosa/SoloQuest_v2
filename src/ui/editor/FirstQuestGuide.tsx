import { PageHeader } from '../select/parts';
import { t } from '../../i18n/t';

/** The steps of the guide: one sentence each, six at most. */
export const GUIDE_STEPS = (): string[] => [
  t('editor.Guide.step1', 'Choose New quest in the editor and give it a title.'),
  t('editor.Guide.step2', 'On the Map tab, draw the rooms and put doors on their walls.'),
  t('editor.Guide.step3', 'Place the monsters and the furniture, and mark where the heroes start.'),
  t('editor.Guide.step4', 'On the Actions tab, add an action for each letter on the map.'),
  t('editor.Guide.step5', 'Run the Quest check and fix every error.'),
  t('editor.Guide.step6', 'Approve the quest, then play it from My quests.'),
];

/** One short page: how to make a first quest. */
export function FirstQuestGuide({ onBack }: { onBack(): void }) {
  return (
    <div className="app fr guide-page" data-testid="guide">
      <PageHeader title={t('editor.Guide.title', 'Make your first quest')} onBack={onBack} />
      <ol className="guide-steps">
        {GUIDE_STEPS().map((s, i) => (
          <li key={i}>{s}</li>
        ))}
      </ol>
    </div>
  );
}
