/**
 * Stable ids for effects, choice options and monster traits (decision 118). Pure.
 *
 * A translation key names an item of a list by its id when every item of the list has a unique
 * one, else by its position (`src/i18n/questText.ts`). Bundled quests have no ids on these lists,
 * so their keys are positions. When the editor changes such a list, every item keeps the key it
 * has now: an old item gets its old key as its id (its position, `"2"`, in a list without ids), a
 * new item gets a fresh id (`e4`, `o2`, `t3`). A list where every id is its own position again is
 * written without ids, so a note saved without a change in its lists is the same file.
 *
 * Which old item a changed list item is, in this order: its id when it has one; an old item with
 * the same content; an old item with the same own fields (a choice whose answers changed); the old
 * item at the same place, when the list kept its length and no other item moved (an item edited in
 * place; of the same type for effects); else it is new and gets a fresh id. A copy of an item that
 * is still in the list is new.
 */
import type { Effect, MonsterDef, Note, Quest } from '../quest/schema';

type Option = Extract<Effect, { type: 'promptChoice' }>['options'][number];

/** The id that names each item in its text key now: its id in a fully keyed list, else its position. */
export function keyIds(ids: readonly (string | undefined)[]): string[] {
  const keyed = ids.every((v) => v !== undefined) && new Set(ids).size === ids.length;
  return ids.map((v, i) => (keyed ? v! : String(i)));
}

/** JSON with sorted keys and no `id` at any depth: what an item says, not what it is called. */
function content(x: unknown): string {
  const norm = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(norm);
    if (v && typeof v === 'object')
      return Object.fromEntries(
        Object.entries(v as Record<string, unknown>)
          .filter(([k]) => k !== 'id')
          .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
          .map(([k, w]) => [k, norm(w)]),
      );
    return v;
  };
  return JSON.stringify(norm(x));
}

/** The content of an item without its lists of objects (the options of a choice, the effects of an option). */
function ownContent(x: unknown): string {
  if (!x || typeof x !== 'object') return content(x);
  const own = Object.entries(x as Record<string, unknown>).filter(
    ([, v]) =>
      !(
        Array.isArray(v) &&
        (v.length === 0 || v.some((w) => w && typeof w === 'object' && !Array.isArray(w)))
      ),
  );
  return content(Object.fromEntries(own));
}

/**
 * Fresh ids: the prefix and one more than the highest number with that prefix anywhere in the
 * quest's lists of that kind, so an id is not handed out again while the item that had it is still
 * in the quest. An id can come back after the newest item of its kind is removed.
 */
export class IdCounter {
  private readonly max = new Map<string, number>();
  constructor(ids: Iterable<string> = []) {
    for (const id of ids) this.see(id);
  }
  see(id: string): void {
    const m = /^([a-z])(\d+)$/.exec(id);
    if (!m) return;
    const n = Number(m[2]);
    if (n > (this.max.get(m[1]!) ?? 0)) this.max.set(m[1]!, n);
  }
  next(prefix: 'e' | 'o' | 't'): string {
    const n = (this.max.get(prefix) ?? 0) + 1;
    this.max.set(prefix, n);
    return `${prefix}${n}`;
  }
}

/**
 * The id of every item of `next`, matched against `old` (see the file comment). `null` when every
 * id is its own position: the list needs no ids.
 */
function matchIds<T>(
  old: readonly T[],
  oldOwn: readonly (string | undefined)[],
  next: readonly T[],
  nextOwn: readonly (string | undefined)[],
  sameKind: (a: T, b: T) => boolean,
  fresh: () => string,
): string[] | null {
  const oldIds = keyIds(oldOwn);
  const taken = new Set<string>();
  const out: (string | undefined)[] = nextOwn.map((id) => {
    if (id === undefined || taken.has(id)) return undefined; // a copy gets a fresh id
    taken.add(id);
    return id;
  });
  const free = (j: number) => !taken.has(oldIds[j]!);
  for (const key of [content, ownContent]) {
    const oldKeys = old.map(key);
    for (const [i, item] of next.entries()) {
      if (out[i] !== undefined) continue;
      const c = key(item);
      const j = oldKeys.findIndex((oc, k) => oc === c && free(k));
      if (j >= 0) taken.add((out[i] = oldIds[j]!));
    }
  }
  const inPlace =
    old.length === next.length && out.every((id, i) => id === undefined || oldIds[i] === id);
  if (inPlace)
    for (const [i, item] of next.entries())
      if (out[i] === undefined && free(i) && sameKind(old[i]!, item))
        taken.add((out[i] = oldIds[i]!));
  for (const i of out.keys())
    if (out[i] === undefined) {
      let id = fresh();
      while (taken.has(id)) id = fresh();
      taken.add((out[i] = id));
    }
  const ids = out as string[];
  return ids.every((id, i) => id === String(i)) ? null : ids;
}

function withId<T extends { id?: string | undefined }>(x: T, id: string | undefined): T {
  const { id: _old, ...rest } = x;
  void _old;
  return (id === undefined ? rest : { id, ...rest }) as T;
}

function fixOptions(old: readonly Option[], next: readonly Option[], c: IdCounter): Option[] {
  const ids = matchIds(
    old,
    old.map((o) => o.id),
    next,
    next.map((o) => o.id),
    () => true,
    () => c.next('o'),
  );
  const oldIds = keyIds(old.map((o) => o.id));
  return next.map((o, i) => {
    const id = ids?.[i] ?? String(i);
    const before = old[oldIds.indexOf(id)];
    return withId({ ...o, effects: fixEffects(before?.effects ?? [], o.effects, c) }, ids?.[i]);
  });
}

/**
 * The effects `next` with ids that keep the text keys of `old` (the same list before the change):
 * the ids of the items, and of the choice options and effects inside them, at any depth.
 */
export function fixEffects(
  old: readonly Effect[],
  next: readonly Effect[],
  c: IdCounter,
): Effect[] {
  const ids = matchIds(
    old,
    old.map((e) => e.id),
    next,
    next.map((e) => e.id),
    (a, b) => a.type === b.type,
    () => c.next('e'),
  );
  const oldIds = keyIds(old.map((e) => e.id));
  return next.map((e, i) => {
    const id = ids?.[i] ?? String(i);
    let out: Effect = e;
    if (e.type === 'promptChoice') {
      const before = old[oldIds.indexOf(id)];
      const opts = before?.type === 'promptChoice' ? before.options : [];
      out = { ...e, options: fixOptions(opts, e.options, c) };
    }
    return withId(out, ids?.[i]);
  });
}

/** Every effect and option id of the notes of a quest. */
export function effectIdsOf(notes: readonly Note[]): string[] {
  const out: string[] = [];
  const walk = (list: readonly Effect[]) => {
    for (const e of list) {
      if (e.id) out.push(e.id);
      if (e.type === 'promptChoice')
        for (const o of e.options) {
          if (o.id) out.push(o.id);
          walk(o.effects);
        }
    }
  };
  for (const n of notes) walk(n.effects);
  return out;
}

/** A counter of fresh effect and option ids for one edit of a quest's notes. */
export const effectCounter = (q: Quest): IdCounter => new IdCounter(effectIdsOf(q.notes));

/** Every trait id of the monsters of a quest, on every map. */
function traitIdsOf(q: Quest): string[] {
  const all = [...q.monsters, ...(q.maps ?? []).flatMap((m) => m.monsters)];
  return all.flatMap((m) => m.traitIds ?? []);
}

/**
 * The new traits of a monster with their ids (decision 118). `traitIds` is `undefined` when the
 * traits need none (no traits, or every id is its position).
 */
export function fixTraits(
  q: Quest,
  m: Pick<MonsterDef, 'traits' | 'traitIds'>,
  next: readonly string[],
): string[] | undefined {
  const old = m.traits ?? [];
  const oldOwn =
    m.traitIds && m.traitIds.length === old.length ? m.traitIds : old.map(() => undefined);
  const c = new IdCounter(traitIdsOf(q));
  if (!next.length) return undefined;
  return (
    matchIds(
      old,
      oldOwn,
      next,
      next.map(() => undefined),
      () => true,
      () => c.next('t'),
    ) ?? undefined
  );
}
