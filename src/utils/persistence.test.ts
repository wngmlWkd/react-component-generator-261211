import { describe, expect, it } from 'vitest';
import { loadPersistedValue, savePersistedValue } from './persistence';

describe('persisted values', () => {
  it('returns the fallback when stored data is missing or invalid', () => {
    const storage = {
      getItem: () => '{invalid',
      setItem: () => {},
    };

    expect(loadPersistedValue(storage, 'state', ['fallback'])).toEqual(['fallback']);
  });

  it('writes and restores JSON values', () => {
    let storedValue: string | null = null;
    const storage = {
      getItem: () => storedValue,
      setItem: (_key: string, value: string) => { storedValue = value; },
    };

    savePersistedValue(storage, 'state', ['saved']);

    expect(loadPersistedValue(storage, 'state', [])).toEqual(['saved']);
  });
});
