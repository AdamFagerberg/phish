import { initialState, reduce } from '../machine';
import * as T from '../tuning';
import type { GameEvent, GameState, Rng, StrokeKind, StrokeReading } from '../types';

// mulberry32
function seeded(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DT = 1 / 60;
const stroke = (kind: StrokeKind, energy = 0, completed = false): StrokeReading => ({
  kind,
  energy,
  strokeRate: kind === 'fast' ? 4 : kind === 'slow' ? 1 : 0,
  stroke: completed,
});
const still = stroke('still');
const tick = (s: StrokeReading): GameEvent => ({ type: 'TICK', dt: DT, stroke: s });

function luring(power = 1, seed = 1): GameState {
  const rng = seeded(seed);
  return reduce(reduce(initialState, { type: 'ARM' }, rng), { type: 'CAST', power }, rng);
}

// A freshly hooked fish of the given sizeFactor.
function reeling(sizeFactor: number, seed = 1): GameState {
  const rng = seeded(seed);
  let s = luring(1, seed);
  while (s.phase === 'luring') s = reduce(s, tick(still), rng);
  return { ...s, fish: { speciesId: 'test', weightKg: 1, sizeFactor } };
}

// Sends TICKs with one constant stroke reading until the phase changes or maxSeconds pass.
function run(state: GameState, s: StrokeReading, maxSeconds: number, seed = 1) {
  const rng = seeded(seed);
  const phase = state.phase;
  let seconds = 0;
  let sawRun = false;
  while (state.phase === phase && seconds < maxSeconds) {
    state = reduce(state, tick(s), rng);
    sawRun = sawRun || state.running;
    seconds += DT;
  }
  return { state, seconds, sawRun };
}

describe('idle', () => {
  test('ARM arms the cast', () => {
    expect(reduce(initialState, { type: 'ARM' }, seeded(1)).phase).toBe('casting');
  });

  test('other events are ignored', () => {
    const rng = seeded(1);
    expect(reduce(initialState, { type: 'CAST', power: 1 }, rng)).toBe(initialState);
    expect(reduce(initialState, tick(stroke('fast', 1)), rng)).toBe(initialState);
    expect(reduce(initialState, { type: 'CONTINUE' }, rng)).toBe(initialState);
  });
});

describe('casting', () => {
  const casting = reduce(initialState, { type: 'ARM' }, seeded(1));

  test('a cast below minimum power returns to idle', () => {
    expect(reduce(casting, { type: 'CAST', power: T.MIN_CAST_POWER - 0.01 }, seeded(1))).toEqual(initialState);
  });

  test('no swing within the timeout returns to idle', () => {
    expect(run(casting, still, T.CAST_TIMEOUT - 0.1).state.phase).toBe('casting');
    const done = run(casting, still, T.CAST_TIMEOUT + 1);
    expect(done.state).toEqual(initialState);
    expect(done.seconds).toBeCloseTo(T.CAST_TIMEOUT, 1);
  });

  test('a good cast starts luring with a fish and a bite timer', () => {
    const s = reduce(casting, { type: 'CAST', power: 0.8 }, seeded(1));
    expect(s.phase).toBe('luring');
    expect(s.castPower).toBe(0.8);
    expect(s.fish).not.toBeNull();
    expect(s.biteTimer).toBeGreaterThanOrEqual(T.BITE_TIME_MIN);
    expect(s.biteTimer).toBeLessThanOrEqual(T.BITE_TIME_MAX);
  });

  test('bobber distance grows with cast power, up to 1', () => {
    const weak = reduce(casting, { type: 'CAST', power: 0.2 }, seeded(1));
    const strong = reduce(casting, { type: 'CAST', power: 1 }, seeded(1));
    expect(weak.bobberDistance).toBeGreaterThan(0);
    expect(strong.bobberDistance).toBeGreaterThan(weak.bobberDistance);
    expect(strong.bobberDistance).toBe(1);
  });
});

describe('luring', () => {
  test('the bite timer firing starts reeling', () => {
    const start = luring();
    const { state, seconds } = run(start, still, 60);
    expect(state.phase).toBe('reeling');
    expect(seconds).toBeCloseTo(start.biteTimer, 1);
    expect(state.reelProgress).toBe(T.REEL_START_PROGRESS);
    expect(state.bobberDistance).toBe(start.bobberDistance);
    expect(state.running).toBe(false);
  });

  test('a slow stroke pulls the bobber in and shortens the bite timer', () => {
    const start = luring();
    const s = reduce(start, tick(stroke('slow', 0.2, true)), seeded(1));
    expect(s.bobberDistance).toBeCloseTo(start.bobberDistance - T.LURE_STROKE_PULL);
    expect(s.biteTimer).toBeCloseTo(start.biteTimer - DT - T.LURE_STROKE_BITE_BONUS);
  });

  test('slow movement between strokes only runs the clock', () => {
    const start = luring();
    const s = reduce(start, tick(stroke('slow', 0.2, false)), seeded(1));
    expect(s.bobberDistance).toBe(start.bobberDistance);
    expect(s.biteTimer).toBeCloseTo(start.biteTimer - DT);
  });

  test('fast movement resets the bite timer, so the fish never bites', () => {
    const start = luring();
    const s = reduce({ ...start, biteTimer: 0.01 }, tick(stroke('fast', 1, true)), seeded(1));
    expect(s.phase).toBe('luring');
    expect(s.biteTimer).toBeGreaterThanOrEqual(T.BITE_TIME_MIN);
    expect(s.bobberDistance).toBe(start.bobberDistance);
    expect(run(start, stroke('fast', 1), 60).state.phase).toBe('luring');
  });

  test('the bobber reaching the dock returns to idle', () => {
    const s = { ...luring(), bobberDistance: T.LURE_STROKE_PULL / 2, biteTimer: 100 };
    expect(reduce(s, tick(stroke('slow', 0.2, true)), seeded(1))).toEqual(initialState);
  });

  test('a stroke that reaches the dock and fires the bite on the same tick returns to idle', () => {
    const s = { ...luring(), bobberDistance: T.LURE_STROKE_PULL / 2, biteTimer: T.LURE_STROKE_BITE_BONUS / 2 };
    expect(reduce(s, tick(stroke('slow', 0.2, true)), seeded(1))).toEqual(initialState);
  });

  test('bobberDistance stays within 0–1 for a whole round of constant slow strokes', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const rng = seeded(seed);
      let s = luring(0.15 + (seed % 10) * 0.09, seed);
      for (let i = 0; i < 4000 && s.phase !== 'idle' && s.phase !== 'escaped'; i++) {
        s = reduce(s, tick(stroke('slow', 0.2, true)), rng);
        expect(s.bobberDistance).toBeGreaterThanOrEqual(0);
        expect(s.bobberDistance).toBeLessThanOrEqual(1);
      }
    }
  });

  test('ARM, CAST and CONTINUE are ignored', () => {
    const s = luring();
    expect(reduce(s, { type: 'ARM' }, seeded(1))).toBe(s);
    expect(reduce(s, { type: 'CAST', power: 1 }, seeded(1))).toBe(s);
    expect(reduce(s, { type: 'CONTINUE' }, seeded(1))).toBe(s);
  });
});

describe('reeling', () => {
  test('there is no drain during the grace period, then progress drains', () => {
    const start = reeling(1);
    const grace = run(start, still, T.REEL_GRACE - 0.1).state;
    expect(grace.phase).toBe('reeling');
    expect(grace.reelProgress).toBe(T.REEL_START_PROGRESS);
    const later = run(start, still, T.REEL_GRACE + 0.5).state;
    expect(later.reelProgress).toBeLessThan(T.REEL_START_PROGRESS);
  });

  test('only fast shaking gains progress, in proportion to energy', () => {
    const start = reeling(0);
    const gain = (s: StrokeReading) => reduce(start, tick(s), seeded(1)).reelProgress - start.reelProgress;
    expect(gain(stroke('slow', 1, true))).toBe(0);
    expect(gain(still)).toBe(0);
    expect(gain(stroke('fast', 1))).toBeCloseTo(T.REEL_GAIN_PER_SEC * DT);
    expect(gain(stroke('fast', 0.5))).toBeCloseTo(gain(stroke('fast', 1)) / 2);
  });

  test('gain per unit of shake is scaled down by sizeFactor', () => {
    const gain = (size: number) => {
      const start = reeling(size);
      return reduce(start, tick(stroke('fast', 1)), seeded(1)).reelProgress - start.reelProgress;
    };
    expect(gain(1) / gain(0)).toBeCloseTo(T.REEL_GAIN_SCALE_LARGE / T.REEL_GAIN_SCALE_SMALL);
  });

  test('the bobber comes in as progress rises and goes back out as it drains', () => {
    const start = reeling(0.4);
    const pulled = run(start, stroke('fast', 0.3), 0.5).state;
    expect(pulled.reelProgress).toBeGreaterThan(start.reelProgress);
    expect(pulled.bobberDistance).toBeLessThan(start.bobberDistance);
    const drained = run(start, still, T.REEL_GRACE + 1).state;
    expect(drained.bobberDistance).toBeGreaterThan(pulled.bobberDistance);
    expect(drained.bobberDistance).toBeLessThanOrEqual(1);
  });

  test('progress reaching 100% is a catch', () => {
    const { state } = run(reeling(0.2), stroke('fast', 1), 30);
    expect(state.phase).toBe('caught');
    expect(state.reelProgress).toBe(1);
    expect(state.bobberDistance).toBe(0);
    expect(state.running).toBe(false);
    expect(state.fish).not.toBeNull();
  });

  test('doing nothing after a bite always loses the fish', () => {
    for (const size of [0, 0.25, 0.5, 0.75, 1]) {
      for (const idle of [still, stroke('slow', 0.3, true)]) {
        const { state, seconds } = run(reeling(size), idle, 60);
        expect(state.phase).toBe('escaped');
        expect(state.reelProgress).toBe(0);
        expect(state.running).toBe(false);
        expect(seconds).toBeGreaterThan(T.REEL_GRACE);
      }
    }
  });

  test('large fish make 2 s runs every 3–5 s with double drain; small fish never run', () => {
    expect(run(reeling(T.RUN_MIN_SIZE_FACTOR - 0.01), stroke('fast', 0.05), 30).sawRun).toBe(false);

    // Follow a big fish whose progress is pinned at 50%, and time its runs.
    const rng = seeded(9);
    let s = reeling(1);
    const flips: number[] = [];
    for (let t = 0; t < 20; t += DT) {
      const wasRunning = s.running;
      s = reduce({ ...s, reelProgress: 0.5 }, tick(still), rng);
      if (s.running !== wasRunning) flips.push(t);
      if (t > T.REEL_GRACE) {
        const expected = T.REEL_DRAIN_LARGE * (s.running ? T.RUN_DRAIN_MULTIPLIER : 1) * DT;
        expect(0.5 - s.reelProgress).toBeCloseTo(expected);
      }
    }
    expect(flips.length).toBeGreaterThanOrEqual(4);
    expect(flips[0]).toBeGreaterThanOrEqual(T.RUN_GAP_MIN - 0.05);
    expect(flips[0]).toBeLessThanOrEqual(T.RUN_GAP_MAX + 0.05);
    expect(flips[1] - flips[0]).toBeCloseTo(T.RUN_DURATION, 1);
    expect(flips[2] - flips[1]).toBeGreaterThanOrEqual(T.RUN_GAP_MIN - 0.05);
    expect(flips[2] - flips[1]).toBeLessThanOrEqual(T.RUN_GAP_MAX + 0.05);
  });
});

describe('steady shaker', () => {
  // Time taken and total shake energy spent (energy × seconds) on one fish.
  const land = (size: number, energy: number, seed = 1) => {
    const { state, seconds } = run(reeling(size, seed), stroke('fast', energy), 120, seed);
    return { phase: state.phase, seconds, spent: seconds * energy };
  };

  test('lands a small fish quickly', () => {
    const small = land(0.1, 0.6);
    expect(small.phase).toBe('caught');
    expect(small.seconds).toBeLessThan(3);
  });

  test('needs measurably more time and energy for a large fish', () => {
    const small = land(0.1, 0.9);
    const medium = land(0.5, 0.9);
    const large = land(0.9, 0.9);
    expect(large.phase).toBe('caught');
    expect(medium.seconds).toBeGreaterThan(small.seconds * 1.3);
    expect(large.seconds).toBeGreaterThan(medium.seconds * 2);
    expect(large.spent).toBeGreaterThan(small.spent * 3);
  });

  test('a moderate shake that lands a small fish cannot land a legendary', () => {
    expect(land(0.1, 0.5).phase).toBe('caught');
    expect(land(1, 0.5).phase).toBe('escaped');
  });

  test('a legendary fish is landable within about 20 s of strong shaking', () => {
    for (let seed = 1; seed <= 20; seed++) {
      for (const size of [0.85, 1]) {
        const result = land(size, 1, seed);
        expect(result.phase).toBe('caught');
        expect(result.seconds).toBeLessThan(20);
      }
    }
  });
});

describe('caught / escaped', () => {
  test('CONTINUE returns to idle; everything else is ignored', () => {
    const rng = seeded(1);
    for (const phase of ['caught', 'escaped'] as const) {
      const s: GameState = { ...reeling(0.5), phase };
      expect(reduce(s, tick(stroke('fast', 1)), rng)).toBe(s);
      expect(reduce(s, { type: 'ARM' }, rng)).toBe(s);
      expect(reduce(s, { type: 'CONTINUE' }, rng)).toEqual(initialState);
    }
  });
});

test('reduce does not mutate its input and is deterministic for a given seed', () => {
  const start = Object.freeze(reeling(1));
  const a = run(start, stroke('fast', 0.9), 5, 3).state;
  const b = run(start, stroke('fast', 0.9), 5, 3).state;
  expect(a).toEqual(b);
});
