import { Dialog } from '../shared/Frame';
import { t } from '../../i18n/t';
import { checkLines, isClean, type CheckLine, type QuestFileReport } from './questCheck';

function Lines({ title, lines, testId }: { title: string; lines: CheckLine[]; testId: string }) {
  if (lines.length === 0) return null;
  return (
    <section data-testid={testId}>
      <h3 className="qc-head">{title}</h3>
      <ul className="qc-list">
        {lines.map((l, i) => (
          <li key={i}>
            {l.element !== '' && <b>{l.element}: </b>}
            {l.message} <span className="qc-path">{l.path}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * The Quest check report. Errors block the import (only Close). Warnings and a clean file offer
 * Import. One plain line per item: the element name, the message, the short path.
 */
export function QuestCheckDialog({
  report,
  onImport,
  onClose,
}: {
  report: QuestFileReport;
  /** Left out: the report is only read (the check of the open draft), so there is no Import. */
  onImport?: (() => void) | undefined;
  onClose(): void;
}) {
  const { errors, warnings } = checkLines(report);
  const blocked = errors.length > 0 || onImport === undefined;
  return (
    <Dialog
      title={t('editor.QuestCheck.title', 'Quest check')}
      onClose={onClose}
      foot={
        blocked ? (
          <button className="btn" onClick={onClose}>
            {t('editor.QuestCheck.close', 'Close')}
          </button>
        ) : (
          <>
            <button className="btn alt" onClick={onClose}>
              {t('editor.QuestCheck.cancel', 'Cancel')}
            </button>
            <button className="btn" data-testid="check-import" onClick={onImport}>
              {t('editor.QuestCheck.import', 'Import')}
            </button>
          </>
        )
      }
    >
      {isClean(report) && (
        <p data-testid="check-clean">{t('editor.QuestCheck.noProblems', 'No problems found')}</p>
      )}
      <Lines title={t('editor.QuestCheck.errors', 'Errors')} lines={errors} testId="check-errors" />
      <Lines
        title={t('editor.QuestCheck.warnings', 'Warnings')}
        lines={warnings}
        testId="check-warnings"
      />
    </Dialog>
  );
}
