import { useRef, useState } from 'react';
import { useModal } from '../shared/useModal';
import { useStore } from 'zustand';
import { emptyQuest, exportQuest, importQuest } from '../../engine/editor';
import type { Issue } from '../../engine/editor';
import type { Quest } from '../../engine/quest/schema';
import type { EditorStore } from './editorStore';
import { t } from '../../i18n/t';
import { QuestCheckDialog } from './QuestCheckDialog';
import { checkText, downloadText, questFile, type QuestFileReport } from './questCheck';

export { titleSlug } from './questCheck';

/** True when the draft is still the blank quest the editor made (nothing to lose). */
export function isBlank(quest: Quest): boolean {
  const blank = emptyQuest({ id: quest.id, number: quest.number, title: quest.title });
  return exportQuest(blank) === exportQuest(quest);
}

export function exportDraft(store: EditorStore) {
  const { canon: quest, say } = store.getState();
  const r = questFile(quest);
  if (!r.ok) {
    say(
      t(
        'editor.QuestFile.cannotExportToFix',
        'Cannot export: {count} {v1} to fix first. See Problems.',
        { count: r.errors.length, v1: r.errors.length === 1 ? 'problem' : 'problems' },
      ),
    );
    return;
  }
  downloadText(r.name, r.text);
  say(t('editor.QuestFile.exported', 'Exported {name}.', { name: r.name }));
}

type Pending =
  | { kind: 'check'; text: string; report: QuestFileReport }
  | { kind: 'confirm'; quest: Quest; notes: readonly string[]; warnings: Issue[] };

function load(store: EditorStore, quest: Quest, warnings: Issue[]) {
  const cur = store.getState().canon;
  // The draft keeps its own id, so Save writes to the same quest.
  const next: Quest = { ...quest, id: cur.id };
  const ok = store.getState().applyQuest(() => ({ ok: true, quest: next, warnings }));
  if (ok) {
    store.getState().select(null);
    store
      .getState()
      .say(
        t(
          'editor.QuestFile.importedUndoBringsThe',
          'Imported {title}. Undo brings the old draft back.',
          { title: next.title },
        ),
      );
  }
}

/** Header button: choose a file, check it, load it as one undo step. */
export function ImportButton({ store }: { store: EditorStore }) {
  const s = useStore(store);
  const [pending, setPending] = useState<Pending | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    setPending({ kind: 'check', text, report: checkText(text) });
  };

  /** The Quest check was accepted: read the file and load it (asking first when the draft has work). */
  const accept = (text: string) => {
    const r = importQuest(text);
    if (!r.ok) {
      setPending({ kind: 'check', text, report: checkText(text) });
      return;
    }
    const notes = r.warnings.map((w) => w.message);
    if (isBlank(s.canon)) {
      load(store, r.quest, r.warnings);
      setPending(null);
      return;
    }
    setPending({ kind: 'confirm', quest: r.quest, notes, warnings: r.warnings });
  };

  const close = () => setPending(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  useModal(sheetRef, { active: pending?.kind === 'confirm', onEscape: close, focus: 'first' });

  return (
    <>
      <button className="chip" onClick={() => input.current?.click()}>
        {t('editor.QuestFile.import', 'Import')}
      </button>
      <input
        ref={input}
        type="file"
        hidden
        accept=".json,application/json"
        aria-label={t('editor.QuestFile.importFile', 'Import file')}
        onChange={(e) => {
          void onFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      {pending?.kind === 'check' && (
        <QuestCheckDialog
          report={pending.report}
          onImport={() => accept(pending.text)}
          onClose={close}
        />
      )}
      {pending?.kind === 'confirm' && (
        <div className="veil ed-sheet-wrap">
          <div
            className="ed-sheet"
            ref={sheetRef}
            role="dialog"
            aria-modal="true"
            aria-label={t('editor.QuestFile.replaceTheDraft', 'Replace the draft')}
          >
            <>
              <h2>{t('editor.QuestFile.replaceYourDraft', 'Replace your draft?')}</h2>
              <p>
                {t(
                  'editor.QuestFile.theFileHolds',
                  'The file holds “{title}”. It will replace the quest you are editing. Undo brings your draft back.',
                  { title: pending.quest.title },
                )}
              </p>
              {pending.notes.length > 0 && (
                <ul>
                  {pending.notes.map((n, i) => (
                    <li key={i}>{n}</li>
                  ))}
                </ul>
              )}
              <div className="ed-sheet-actions">
                <button
                  className="btn"
                  onClick={() => {
                    load(store, pending.quest, pending.warnings);
                    close();
                  }}
                >
                  {t('editor.QuestFile.replaceTheDraft', 'Replace the draft')}
                </button>
                <button className="btn alt" onClick={close}>
                  {t('editor.QuestFile.keepMyDraft', 'Keep my draft')}
                </button>
              </div>
            </>
          </div>
        </div>
      )}
    </>
  );
}

/** Header button: the Quest check of the open draft. Read only. */
export function CheckButton({ store }: { store: EditorStore }) {
  const [report, setReport] = useState<QuestFileReport | null>(null);
  return (
    <>
      <button
        className="chip"
        data-testid="quest-check"
        onClick={() => setReport(checkText(exportQuest(store.getState().canon)))}
      >
        {t('editor.QuestFile.questCheck', 'Quest check')}
      </button>
      {report && <QuestCheckDialog report={report} onClose={() => setReport(null)} />}
    </>
  );
}
