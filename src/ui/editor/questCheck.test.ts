import { describe, expect, it } from 'vitest';
import { emptyQuest, exportQuest } from '../../engine/editor';
import q01 from '../../content/quests/q01-the-trial.json';
import { parseQuest } from '../../engine/quest/loader';
import { checkLines, checkText, isClean, questFile, titleSlug } from './questCheck';

const quest = () => parseQuest(q01);
const blank = () => emptyQuest({ id: 'user-a', number: 1, title: 'The Cellar!' });

describe('quest check helpers', () => {
  it('slugs a title', () => {
    expect(titleSlug('The Cellar!')).toBe('the-cellar');
    expect(titleSlug('!!!')).toBe('quest');
  });

  it('exports a good quest as one json file', () => {
    const f = questFile(quest());
    expect(f.ok).toBe(true);
    if (f.ok) {
      expect(f.name).toBe('the-trial.hqquest.json');
      expect(() => JSON.parse(f.text)).not.toThrow();
    }
  });

  it('reports a file that is not JSON as one error with a path', () => {
    const r = checkText('{ nope');
    expect(r.ok).toBe(false);
    const lines = checkLines(r);
    expect(lines.errors).toHaveLength(1);
    expect(lines.errors[0]?.path).toBe('$');
    expect(isClean(r)).toBe(false);
  });

  it('a file of the editor passes the check', () => {
    const r = checkText(exportQuest(quest()));
    expect(r.errors).toEqual([]);
  });

  it('a blank quest names what is missing', () => {
    const lines = checkLines(checkText(exportQuest(blank())));
    expect(lines.errors[0]?.message).toContain('objective');
  });
});
