export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function loadPersistedValue<T>(
  storage: KeyValueStorage,
  key: string,
  fallback: T,
): T {
  try {
    const storedValue = storage.getItem(key);
    return storedValue === null ? fallback : (JSON.parse(storedValue) as T);
  } catch {
    return fallback;
  }
}

export function savePersistedValue<T>(
  storage: KeyValueStorage,
  key: string,
  value: T,
): void {
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Keep the in-memory app usable when browser storage is unavailable.
  }
}
