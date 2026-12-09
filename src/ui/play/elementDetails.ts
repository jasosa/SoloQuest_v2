/**
 * What the players may know about a tapped element (decision 127, "Details" row of the margin
 * note). Pure: it takes data the players already see and returns plain lines. It never takes a
 * secret: a door is always a closed door, an armed trap has no kind, unfired notes are not here.
 */
import type { MonsterView, TrapView } from '../../engine/game/view';
import { t } from '../../i18n/t';

export interface ElementDetails {
  /** Name and what it is, one line. */
  readonly what: string;
  /** Facts the players may know, one line each. */
  readonly facts: readonly string[];
  /** Labels of the quest buttons of this element that can be pressed now. */
  readonly buttons: readonly string[];
}

export function doorDetails(opts: {
  both: boolean;
  magic: boolean;
  buttons: readonly string[];
}): ElementDetails {
  return {
    what: opts.magic
      ? t('play.details.magicDoor', 'A magic door')
      : t('play.details.door', 'Closed door'),
    facts: opts.magic
      ? [t('play.details.neverOpens', 'It does not open.')]
      : [
          opts.both
            ? t('play.details.bothSides', 'Both sides are explored.')
            : t('play.details.oneSide', 'One side is not explored.'),
        ],
    buttons: opts.buttons,
  };
}

export function furnitureDetails(opts: {
  name: string;
  cells: readonly (readonly [number, number])[];
  buttons: readonly string[];
}): ElementDetails {
  const xs = opts.cells.map((c) => c[0]);
  const ys = opts.cells.map((c) => c[1]);
  const w = Math.max(...xs) - Math.min(...xs) + 1;
  const h = Math.max(...ys) - Math.min(...ys) + 1;
  return {
    what: t('play.details.furniture', '{name}. Furniture, {w} x {h} squares', {
      name: opts.name,
      w,
      h,
    }),
    facts: [],
    buttons: opts.buttons,
  };
}

export function trapDetails(opts: {
  trap: Pick<TrapView, 'state' | 'kind' | 'furniture'>;
  kindName?: string;
  buttons: readonly string[];
}): ElementDetails {
  const { trap } = opts;
  const known = trap.state !== 'armed' && trap.kind !== undefined && opts.kindName !== undefined;
  const state =
    trap.state === 'sprung'
      ? t('play.details.sprung', 'It has sprung.')
      : trap.state === 'disarmed'
        ? t('play.details.disarmed', 'It is disarmed.')
        : t('play.details.armed', 'It is armed.');
  return {
    what: known
      ? t('play.details.trapKind', 'Trap. {kind}', { kind: opts.kindName as string })
      : t('play.details.trapUnknown', 'Trap. The kind is not known'),
    facts: [state],
    buttons: opts.buttons,
  };
}

export function monsterDetails(opts: {
  m: Pick<
    MonsterView,
    | 'name'
    | 'stats'
    | 'body'
    | 'maxBody'
    | 'state'
    | 'size'
    | 'special'
    | 'wandering'
    | 'added'
    | 'abilities'
  >;
  code: string;
  buttons: readonly string[];
}): ElementDetails {
  const { m } = opts;
  const s = m.stats;
  const facts = [
    t('play.details.printed', 'Move {move}, Att {att}, Def {def}, Body {body}, Mind {mind}', {
      move: s.move,
      att: s.att,
      def: s.def,
      body: s.body,
      mind: s.mind,
    }),
  ];
  if (m.size && m.size > 1)
    facts.push(t('play.details.large', 'Large: {n} x {n} squares', { n: m.size }));
  if (m.special) facts.push(t('play.details.special', 'Special monster'));
  if (m.state === 'stone') facts.push(t('play.details.stone', 'Stone. It does not act.'));
  else if (m.state === 'dormant')
    facts.push(t('play.details.dormant', 'Dormant. It does not act.'));
  if (m.wandering) facts.push(t('play.details.wandering', 'Wandering monster'));
  if (m.added) facts.push(t('play.details.added', 'Added in play'));
  if (m.abilities.length > 0) facts.push(m.abilities.map((a) => a.name).join(', '));
  return { what: `${opts.code} ${m.name}`, facts, buttons: opts.buttons };
}
