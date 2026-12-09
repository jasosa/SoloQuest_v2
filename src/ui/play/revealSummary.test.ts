import { describe, expect, it } from 'vitest';
import type { Fx } from '../store/gameStore';
import { plural, revealSummary } from './revealSummary';

const fx = (monsters: { type: string; name: string; count: number }[]): Fx =>
  ({ diff: { monsters, furniture: [], doors: [] } }) as unknown as Fx;

describe('revealSummary', () => {
  it('pluralises mummy as Mummies', () => {
    expect(revealSummary(fx([{ type: 'mummy', name: 'Mummy', count: 2 }]))).toBe(
      'Revealed: 2 Mummies',
    );
  });
  it('pluralises orc', () => {
    expect(revealSummary(fx([{ type: 'orc', name: 'Orc', count: 3 }]))).toBe('Revealed: 3 Orcs');
  });
  it('keeps the name of a named boss alone', () => {
    expect(revealSummary(fx([{ type: 'orc', name: 'Ulag', count: 1 }]))).toBe('Revealed: 1 Ulag');
  });
  it('uses the type name for two named monsters in a group', () => {
    expect(revealSummary(fx([{ type: 'orc', name: 'Ulag', count: 2 }]))).toBe('Revealed: 2 Orcs');
  });
  it('plural handles y, sibilants and plain nouns', () => {
    expect(plural('bookcase')).toBe('bookcases');
    expect(plural('torch')).toBe('torches');
    expect(plural('chest')).toBe('chests');
    expect(plural('key')).toBe('keys');
  });
});
