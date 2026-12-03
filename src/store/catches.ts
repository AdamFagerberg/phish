import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { CatchRecord } from '../game/types';

type CatchesState = {
  records: CatchRecord[];
  addCatch(r: CatchRecord): void;
};

// Hydration from AsyncStorage is asynchronous: `records` is empty for a moment after launch.
export const useCatches = create<CatchesState>()(
  persist(
    (set) => ({
      records: [],
      addCatch: (r) => set((s) => ({ records: [...s.records, r] })),
    }),
    {
      name: 'phish-catches',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ records: s.records }),
    },
  ),
);

// speciesId → heaviest kg
export function bestBySpecies(records: CatchRecord[]): Record<string, number> {
  const best: Record<string, number> = {};
  for (const r of records) {
    if (!(r.speciesId in best) || r.weightKg > best[r.speciesId]) best[r.speciesId] = r.weightKg;
  }
  return best;
}
