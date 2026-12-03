import type { CatchRecord, Fish, GameState, StrokeReading } from './types';

// Side effects are not in the reducer (PLAN.md section 6). They are derived here, as data,
// from the state before and after one `reduce` call; useGame carries them out in order.
export type Effect =
  | { type: 'resetCast' } // entering casting: clear the cast detector
  | { type: 'tick' } // lure stroke
  | { type: 'bite'; sizeFactor: number } // the fish strikes; the fight pulses follow the burst
  | { type: 'setRun'; active: boolean }
  | { type: 'stopHaptics' } // every exit from reeling
  | { type: 'success' }
  | { type: 'fail' }
  | { type: 'saveCatch'; fish: Fish };

/** `stroke` is the reading of the TICK that caused the change, if it was a TICK. */
export function diffEffects(prev: GameState, next: GameState, stroke?: StrokeReading): Effect[] {
  const effects: Effect[] = [];

  if (next.phase === 'casting' && prev.phase !== 'casting') effects.push({ type: 'resetCast' });

  if (prev.phase === 'luring') {
    if (next.phase === 'reeling' && next.fish) effects.push({ type: 'bite', sizeFactor: next.fish.sizeFactor });
    else if (next.phase === 'luring' && stroke?.stroke) effects.push({ type: 'tick' });
  }

  if (prev.phase === 'reeling') {
    if (next.phase !== 'reeling') {
      effects.push({ type: 'stopHaptics' });
      if (next.phase === 'caught' && next.fish) effects.push({ type: 'success' }, { type: 'saveCatch', fish: next.fish });
      if (next.phase === 'escaped') effects.push({ type: 'fail' });
    } else if (next.running !== prev.running) {
      effects.push({ type: 'setRun', active: next.running });
    }
  }

  return effects;
}

/** True when `fish` beats every earlier catch of its species. A first catch is a record. */
export function isNewRecord(records: CatchRecord[], fish: Fish): boolean {
  return records.every((r) => r.speciesId !== fish.speciesId || r.weightKg < fish.weightKg);
}
