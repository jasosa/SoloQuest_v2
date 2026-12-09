import {
  checkQuestFile,
  type QuestFileItem,
  type QuestFileReport,
} from '../../engine/quest/checkFile';
import { exportQuestChecked } from '../../engine/editor';
import type { Quest } from '../../engine/quest/schema';
import { QUEST_FILE_EXTENSION } from '../../engine/editor/io';

export type { QuestFileItem, QuestFileReport };

/** One line of the Quest check: the element name (may be empty), the message and the short path. */
export interface CheckLine {
  element: string;
  message: string;
  path: string;
}

export function checkLine(item: QuestFileItem): CheckLine {
  return { element: item.element ?? '', message: item.message, path: item.path };
}

/** Errors first, then warnings, as the lines the dialog shows. */
export function checkLines(report: QuestFileReport): {
  errors: CheckLine[];
  warnings: CheckLine[];
} {
  return { errors: report.errors.map(checkLine), warnings: report.warnings.map(checkLine) };
}

/** True when the report has nothing to show. */
export function isClean(report: QuestFileReport): boolean {
  return report.errors.length === 0 && report.warnings.length === 0;
}

/** Run the Quest check on the text of a file. Never throws. */
export function checkText(text: string): QuestFileReport {
  return checkQuestFile(text);
}

/** `The Cellar!` becomes `the-cellar`. Never empty. */
export function titleSlug(title: string): string {
  const s = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return s === '' ? 'quest' : s;
}

export type QuestFile = { ok: true; name: string; text: string } | { ok: false; errors: string[] };

/** The single `.json` file for a quest, or the errors that stop the export. */
export function questFile(quest: Quest): QuestFile {
  const r = exportQuestChecked(quest);
  if (!r.ok) return { ok: false, errors: r.errors };
  return { ok: true, name: `${titleSlug(quest.title)}${QUEST_FILE_EXTENSION}`, text: r.text };
}

/** Save text as a file through the browser. */
export function downloadText(name: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
