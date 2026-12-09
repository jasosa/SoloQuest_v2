import { describe, expect, it } from 'vitest';
import { GUIDE_STEPS } from './FirstQuestGuide';

describe('first quest guide', () => {
  it('has at most six steps, one sentence each, no em-dashes', () => {
    const steps = GUIDE_STEPS();
    expect(steps.length).toBeLessThanOrEqual(6);
    for (const s of steps) {
      expect(s).not.toContain(String.fromCharCode(0x2014));
      expect(s).not.toContain(String.fromCharCode(0x2013));
      expect(s.match(/[.!?]/g)?.length).toBe(1);
    }
  });
});
