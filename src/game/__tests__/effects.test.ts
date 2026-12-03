import { diffEffects, isNewRecord } from '../effects';
import { initialState } from '../machine';
import type { Fish, GameState, Phase, StrokeReading } from '../types';

const fish: Fish = { speciesId: 'sandfin', weightKg: 0.5, sizeFactor: 0.4 };
const at = (phase: Phase, extra: Partial<GameState> = {}): GameState => ({ ...initialState, phase, fish, ...extra });
const reading = (stroke: boolean): StrokeReading => ({ kind: 'slow', energy: 0.1, strokeRate: 2, stroke });

describe('diffEffects', () => {
  test('nothing when nothing relevant changed', () => {
    expect(diffEffects(at('idle'), at('idle'))).toEqual([]);
    expect(diffEffects(at('casting'), at('casting', { phaseTime: 1 }), reading(true))).toEqual([]);
    expect(diffEffects(at('reeling'), at('reeling', { reelProgress: 0.5 }), reading(true))).toEqual([]);
  });

  test('entering casting resets the cast detector', () => {
    expect(diffEffects(at('idle'), at('casting'))).toEqual([{ type: 'resetCast' }]);
  });

  test('a completed stroke while luring ticks', () => {
    expect(diffEffects(at('luring'), at('luring', { biteTimer: 1 }), reading(true))).toEqual([{ type: 'tick' }]);
    expect(diffEffects(at('luring'), at('luring', { biteTimer: 1 }), reading(false))).toEqual([]);
  });

  test('the cast itself does not tick', () => {
    expect(diffEffects(at('casting'), at('luring'), reading(true))).toEqual([]);
  });

  test('the bite carries the size of the fish and does not tick', () => {
    expect(diffEffects(at('luring'), at('reeling'), reading(true))).toEqual([{ type: 'bite', sizeFactor: 0.4 }]);
  });

  test('bobber reaching the dock while luring has no effects', () => {
    expect(diffEffects(at('luring'), initialState, reading(true))).toEqual([]);
  });

  test('run flips while reeling', () => {
    expect(diffEffects(at('reeling'), at('reeling', { running: true }))).toEqual([{ type: 'setRun', active: true }]);
    expect(diffEffects(at('reeling', { running: true }), at('reeling'))).toEqual([{ type: 'setRun', active: false }]);
  });

  test('caught: stop, then success and save', () => {
    expect(diffEffects(at('reeling', { running: true }), at('caught'))).toEqual([
      { type: 'stopHaptics' },
      { type: 'success' },
      { type: 'saveCatch', fish },
    ]);
  });

  test('escaped: stop, then fail', () => {
    expect(diffEffects(at('reeling'), at('escaped'))).toEqual([{ type: 'stopHaptics' }, { type: 'fail' }]);
  });

  test('any other exit from reeling still stops haptics', () => {
    expect(diffEffects(at('reeling'), initialState)).toEqual([{ type: 'stopHaptics' }]);
  });

  test('continuing after a result has no effects', () => {
    expect(diffEffects(at('caught'), initialState)).toEqual([]);
    expect(diffEffects(at('escaped'), initialState)).toEqual([]);
  });
});

describe('isNewRecord', () => {
  const rec = (speciesId: string, weightKg: number) => ({ speciesId, weightKg, caughtAt: 0 });

  test('first catch of a species is a record', () => {
    expect(isNewRecord([], fish)).toBe(true);
    expect(isNewRecord([rec('reed-darter', 5)], fish)).toBe(true);
  });

  test('heavier than the previous best', () => {
    expect(isNewRecord([rec('sandfin', 0.3), rec('sandfin', 0.49)], fish)).toBe(true);
  });

  test('equal or lighter is not a record', () => {
    expect(isNewRecord([rec('sandfin', 0.5)], fish)).toBe(false);
    expect(isNewRecord([rec('sandfin', 0.3), rec('sandfin', 0.9)], fish)).toBe(false);
  });
});
