import { describe, expect, it } from 'vitest';
import { parseQuest } from './loader';
import { FORMAT_VERSION } from './schema';
import {
  MIGRATIONS,
  QuestVersionError,
  formatVersionOf,
  migrateFormat,
  migrateQuest,
} from './migrate';
import { testQuestData } from './testQuest';

describe('formatVersion', () => {
  it('a quest without the field loads and reads as version 1', () => {
    expect('formatVersion' in testQuestData).toBe(false);
    expect(formatVersionOf(testQuestData)).toBe(1);
    expect(migrateQuest(testQuestData)).toEqual(testQuestData);
    expect(parseQuest(testQuestData).id).toBe('test-quest');
  });

  it('a quest that names the current version loads', () => {
    const q = parseQuest({ ...testQuestData, formatVersion: FORMAT_VERSION });
    expect(q.formatVersion).toBe(FORMAT_VERSION);
  });

  it('refuses a future version with a clear message', () => {
    const future = { ...testQuestData, formatVersion: FORMAT_VERSION + 1 };
    expect(() => migrateQuest(future)).toThrow(QuestVersionError);
    expect(() => migrateQuest(future)).toThrow(/format version 2.*up to version 1.*Update the app/);
    expect(() => parseQuest(future)).toThrow(QuestVersionError);
  });

  it('refuses a version that is not a whole number', () => {
    for (const v of [0, -1, 1.5, '1', null])
      expect(() => migrateQuest({ ...testQuestData, formatVersion: v })).toThrow(/whole number/);
  });

  it('the bundled table has a step for every version below the current one', () => {
    for (let v = 1; v < FORMAT_VERSION; v++) expect(MIGRATIONS[v]).toBeTypeOf('function');
  });
});

describe('migrateFormat with a table of steps', () => {
  const table = {
    1: (r: Record<string, unknown>) => ({ ...r, title: `${String(r.title)} (v2)` }),
    2: (r: Record<string, unknown>) => ({ ...r, steps: [...((r.steps as string[]) ?? []), 'two'] }),
  };

  it('runs every step from the version of the file up to the target, in order', () => {
    const out = migrateFormat({ title: 'T' }, table, 3);
    expect(out).toEqual({ title: 'T (v2)', steps: ['two'], formatVersion: 3 });
    const mid = migrateFormat({ title: 'T', formatVersion: 2 }, table, 3);
    expect(mid).toEqual({ title: 'T', steps: ['two'], formatVersion: 3 });
  });

  it('refuses a file newer than the target and a gap in the table', () => {
    expect(() => migrateFormat({ formatVersion: 4 }, table, 3)).toThrow(/format version 4/);
    expect(() => migrateFormat({}, { 2: table[2] }, 3)).toThrow(/No way to upgrade/);
  });
});
