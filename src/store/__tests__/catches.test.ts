import type { CatchRecord } from '../../game/types';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const KEY = 'phish-catches';

// A fresh module registry gives a fresh store and a fresh (empty) AsyncStorage mock.
function freshModules() {
  jest.resetModules();
  const storage = require('@react-native-async-storage/async-storage') as {
    getItem(key: string): Promise<string | null>;
    setItem(key: string, value: string): Promise<void>;
  };
  const store = require('../index') as typeof import('../index');
  return { storage, ...store };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const rec = (speciesId: string, weightKg: number, caughtAt = 0): CatchRecord => ({ speciesId, weightKg, caughtAt });

describe('bestBySpecies', () => {
  const { bestBySpecies } = freshModules();

  test('empty', () => {
    expect(bestBySpecies([])).toEqual({});
  });

  test('single record', () => {
    expect(bestBySpecies([rec('sandfin', 0.5)])).toEqual({ sandfin: 0.5 });
  });

  test('keeps the heaviest per species', () => {
    const records = [rec('sandfin', 0.5), rec('reed-darter', 0.3), rec('sandfin', 0.9), rec('sandfin', 0.4)];
    expect(bestBySpecies(records)).toEqual({ sandfin: 0.9, 'reed-darter': 0.3 });
  });
});

describe('useCatches', () => {
  test('addCatch appends', async () => {
    const { useCatches } = freshModules();
    await flush(); // let the initial (empty) hydration finish
    useCatches.getState().addCatch(rec('sandfin', 0.5, 1));
    useCatches.getState().addCatch(rec('reed-darter', 0.3, 2));
    expect(useCatches.getState().records).toEqual([rec('sandfin', 0.5, 1), rec('reed-darter', 0.3, 2)]);
  });

  test('records survive a restart', async () => {
    const first = freshModules();
    await flush();
    first.useCatches.getState().addCatch(rec('sandfin', 0.5, 1));
    first.useCatches.getState().addCatch(rec('coral-snapjaw', 2.2, 2));
    await flush();
    const written = await first.storage.getItem(KEY);
    expect(written).not.toBeNull();

    // "Restart": new store instance, storage carrying only what the first one wrote.
    jest.resetModules();
    const storage = require('@react-native-async-storage/async-storage');
    await storage.setItem(KEY, written);
    const second = require('../index') as typeof import('../index');
    expect(second.useCatches).not.toBe(first.useCatches);
    await flush();

    expect(second.useCatches.persist.hasHydrated()).toBe(true);
    expect(second.useCatches.getState().records).toEqual([rec('sandfin', 0.5, 1), rec('coral-snapjaw', 2.2, 2)]);
  });
});
