import { describe, expect, it } from 'vitest';
import { isPromptWithinLimit } from './promptValidation';

describe('isPromptWithinLimit', () => {
  it('allows prompts up to 500 characters and rejects longer prompts', () => {
    expect(isPromptWithinLimit('a'.repeat(500))).toBe(true);
    expect(isPromptWithinLimit('a'.repeat(501))).toBe(false);
  });
});
