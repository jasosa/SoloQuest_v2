import { describe, expect, it } from 'vitest';
import { boxTokenFill, tokenTextOn } from './boxColor';

const ctx = (chosen: Record<string, string>) => ({
  chosen,
  packs: [
    { id: 'core', name: 'Base game' },
    { id: 'frozen-horror', name: 'Frozen Horror' },
  ],
});

describe('boxTokenFill', () => {
  it('keeps the fixed fills when nothing is chosen', () => {
    expect(boxTokenFill(undefined)).toBe('var(--green)');
    expect(boxTokenFill('Frozen Horror')).toBe('var(--ice)');
    expect(boxTokenFill(undefined, ctx({}))).toBe('var(--green)');
    expect(boxTokenFill('Frozen Horror', ctx({}))).toBe('var(--ice)');
  });

  it('uses the colour chosen for the box', () => {
    const c = ctx({ core: '#112233', 'frozen-horror': '#aabbcc' });
    expect(boxTokenFill(undefined, c)).toBe('#112233');
    expect(boxTokenFill('Frozen Horror', c)).toBe('#aabbcc');
  });

  it('ignores a choice for another box and a bad colour', () => {
    expect(boxTokenFill(undefined, ctx({ 'frozen-horror': '#aabbcc' }))).toBe('var(--green)');
    expect(boxTokenFill(undefined, ctx({ core: 'red' }))).toBe('var(--green)');
    expect(boxTokenFill('Unknown box', ctx({ core: '#112233' }))).toBe('var(--green)');
  });
});

describe('tokenTextOn', () => {
  it('keeps the token text on the fixed fills and on dark colours', () => {
    expect(tokenTextOn('var(--green)')).toBe('#F2EBDD');
    expect(tokenTextOn('#3b4a78')).toBe('#F2EBDD');
  });

  it('turns ink on a light colour', () => {
    expect(tokenTextOn('#e8d44d')).toBe('#6E1F2A');
    expect(tokenTextOn('#ffffff')).toBe('#6E1F2A');
  });
});
