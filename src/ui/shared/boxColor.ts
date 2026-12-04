import { CORE_PACK } from '../../engine/pack/registry';
import { color } from './tokens';

/**
 * The box colours the player chose in My collection, plus the installed boxes (pack id and name).
 * `chosen` holds only what the player set: a box with no entry keeps its fixed token colour.
 */
export interface TokenFillContext {
  readonly chosen: Readonly<Record<string, string>>;
  readonly packs: readonly { readonly id: string; readonly name: string }[];
}

const HEX = /^#[0-9a-f]{6}$/i;

/**
 * The fill of a monster token (the roster coin too) by the box its enemy comes from. The colour the
 * player chose for that box in My collection, else the fixed one: green for the base game, ice for
 * Frozen Horror. No box means the base game.
 */
export function boxTokenFill(box: string | undefined, ctx?: TokenFillContext): string {
  const id = box === undefined ? CORE_PACK : ctx?.packs.find((p) => p.name === box)?.id;
  const chosen = id === undefined ? undefined : ctx?.chosen[id];
  if (chosen && HEX.test(chosen)) return chosen;
  return box === 'Frozen Horror' ? 'var(--ice)' : 'var(--green)';
}

const channel = (v: number): number => {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};

const luminance = (hex: string): number => {
  const n = parseInt(hex.slice(1), 16);
  return (
    0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255)
  );
};

const contrast = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

/**
 * The colour of the letter (and of the rim) on a token fill: the paper-white token text, or the ink
 * when the chosen colour is too light for it. The fixed fills (CSS variables) keep the token text.
 */
export function tokenTextOn(fill: string): string {
  if (!HEX.test(fill)) return color.tokenText;
  return contrast(fill, color.tokenText) >= contrast(fill, color.ink) ? color.tokenText : color.ink;
}
