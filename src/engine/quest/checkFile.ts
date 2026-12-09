/**
 * Check a quest file for a creator: one call, one plain report. It never throws.
 *
 * Steps: read the JSON (text is parsed, anything else is taken as already parsed), upgrade the
 * format with `migrateQuest`, check the shape with the Zod schema, then run the validator checks
 * (doors on real edges, letters without notes, start area, and the rest). The first two steps stop
 * the check, because the later ones need a quest that has the right shape.
 */
import { board } from '../board/board';
import { migrateQuest, QuestVersionError } from './migrate';
import { QuestSchema, type Quest } from './schema';
import { validateQuestIssues, type IssueRef } from './validate';

export interface QuestFileItem {
  /** Plain English, one short sentence. */
  message: string;
  /** Where it is in the file, for example `doors[2].a`. `$` is the whole file. */
  path: string;
  /** The name or id of the element it is about, when there is one. */
  element?: string;
}

export interface QuestFileReport {
  ok: boolean;
  errors: QuestFileItem[];
  warnings: QuestFileItem[];
}

/** Arrays of the quest file where each kind of element lives. */
const ARRAYS: Partial<Record<IssueRef['kind'], string[]>> = {
  door: ['doors', 'secretDoors', 'falseDoors'],
  block: ['blocks'],
  furniture: ['furniture'],
  monster: ['monsters'],
  trap: ['traps'],
  marker: ['markers'],
  zone: ['zones'],
  note: ['notes'],
  objective: ['objectives'],
  npc: ['npcs'],
  tunnel: ['tunnels'],
  tile: ['roomTiles', 'boardTiles'],
};

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

/** `doors[2].a` from the keys of a Zod path. */
function pathText(keys: readonly PropertyKey[]): string {
  if (keys.length === 0) return '$';
  let out = '';
  for (const k of keys) out += typeof k === 'number' ? `[${k}]` : out ? `.${String(k)}` : String(k);
  return out;
}

/** The id or name of the element a path goes through, when its array item has one. */
function elementAt(data: unknown, keys: readonly PropertyKey[]): string | undefined {
  if (!isObj(data) || keys.length < 2) return undefined;
  const list = data[String(keys[0])];
  const item = Array.isArray(list) ? (list[Number(keys[1])] as unknown) : undefined;
  if (!isObj(item)) return undefined;
  const name = item.id ?? item.name ?? item.label;
  return typeof name === 'string' ? name : undefined;
}

function refPath(quest: Quest, ref: IssueRef | undefined, message: string): string {
  if (!ref) return '$';
  if (ref.kind === 'area') return message.startsWith('start') ? 'start.area' : 'areaOverrides';
  if (ref.kind === 'quest') return '$';
  const arrays = ARRAYS[ref.kind];
  if (!arrays) return '$';
  if (ref.id !== undefined)
    for (const a of arrays) {
      const list = (quest as unknown as Record<string, unknown>)[a];
      if (!Array.isArray(list)) continue;
      const i = list.findIndex((x) => isObj(x) && x.id === ref.id);
      if (i >= 0) return `${a}[${i}]`;
    }
  return arrays[0] ?? '$';
}

/** The words of a Zod message in plain English. */
function plainZod(issue: { code: string; message: string; path: PropertyKey[] }): string {
  const field = String(issue.path[issue.path.length - 1] ?? 'the file');
  const m = issue.message;
  if (issue.code === 'invalid_type') {
    if (/received undefined/.test(m)) return `The field "${field}" is missing.`;
    const want = /expected (\w+)/.exec(m)?.[1] ?? 'another type';
    return `The field "${field}" must be ${want === 'object' ? 'an object' : `a ${want}`}.`;
  }
  if (issue.code === 'unrecognized_keys') {
    const names = /keys?: (.+)$/.exec(m)?.[1] ?? field;
    return `Unknown field ${names}. Check the spelling.`;
  }
  if (issue.code === 'invalid_value')
    return `The field "${field}" has a value that is not allowed.`;
  if (issue.code === 'too_small') return `The field "${field}" is too small or too short.`;
  if (issue.code === 'too_big') return `The field "${field}" is too big or too long.`;
  return `The field "${field}" is not valid.`;
}

const DASHES = new RegExp(`[${String.fromCharCode(0x2013, 0x2014)}]`, 'g');
const clean = (s: string) => s.replace(DASHES, ',');

export function checkQuestFile(rawJson: unknown): QuestFileReport {
  const errors: QuestFileItem[] = [];
  const warnings: QuestFileItem[] = [];
  const fail = (message: string, path = '$', element?: string): QuestFileReport => {
    errors.push(element === undefined ? { message, path } : { message, path, element });
    return { ok: false, errors, warnings };
  };
  try {
    let data: unknown = rawJson;
    if (typeof rawJson === 'string') {
      try {
        data = JSON.parse(rawJson);
      } catch {
        return fail('The file is not valid JSON. Check for a missing comma, quote or bracket.');
      }
    }
    if (!isObj(data)) return fail('The file must hold one quest object, in curly brackets.');

    let migrated: unknown;
    try {
      migrated = migrateQuest(data);
    } catch (e) {
      if (e instanceof QuestVersionError) return fail(clean(e.message), 'schemaVersion');
      return fail('The quest could not be read.');
    }

    const parsed = QuestSchema.safeParse(migrated);
    if (!parsed.success) {
      for (const i of parsed.error.issues.slice(0, 50)) {
        const element = elementAt(migrated, i.path);
        errors.push({
          message: plainZod(i),
          path: pathText(i.path),
          ...(element === undefined ? {} : { element }),
        });
      }
      return { ok: false, errors, warnings };
    }
    const quest = parsed.data;

    if (quest.intro.userText !== undefined)
      warnings.push({
        message: 'The file has personal text (userText). It is ignored on import.',
        path: 'intro.userText',
      });

    for (const issue of validateQuestIssues(quest, board)) {
      const item: QuestFileItem = {
        message: clean(issue.message),
        path: refPath(quest, issue.ref, issue.message),
        ...(issue.ref?.id === undefined ? {} : { element: issue.ref.id }),
      };
      (issue.severity === 'error' ? errors : warnings).push(item);
    }
    return { ok: errors.length === 0, errors, warnings };
  } catch {
    return fail('The quest could not be checked. The file is not shaped like a quest.');
  }
}
