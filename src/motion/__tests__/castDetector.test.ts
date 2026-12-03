import type { CastResult, MotionSample } from '../../game/types';
import { createCastDetector } from '../castDetector';
import { createNoise, trace } from '../testing/traces';

const GYRO_NOISE = 0.1; // rad/s, well above a real gyroscope's noise

// One half-sine pulse of rotation rate about x, then rest. Negative peak = back-swing.
function pulse(startMs: number, peak: number, durationMs: number, noise?: () => number): MotionSample[] {
  return trace(startMs, durationMs, (s) => ({
    rx: peak * Math.sin((Math.PI * s * 1000) / durationMs) + (noise ? noise() * GYRO_NOISE : 0),
  }));
}

function rest(startMs: number, durationMs: number, noise?: () => number): MotionSample[] {
  return trace(startMs, durationMs, () => ({ rx: noise ? noise() * GYRO_NOISE : 0 }));
}

// Back-swing, forward swing, then the phone held still.
function swing(backPeak: number, forwardPeak: number, noise?: () => number): MotionSample[] {
  return [
    ...rest(0, 304, noise),
    ...pulse(304, -backPeak, 256, noise),
    ...pulse(560, forwardPeak, 208, noise),
    ...rest(768, 1008, noise),
  ];
}

function casts(samples: MotionSample[]): CastResult[] {
  const detector = createCastDetector();
  const results: CastResult[] = [];
  for (const s of samples) {
    const result = detector.push(s);
    if (result) results.push(result);
  }
  return results;
}

test('a back-then-forward swing gives exactly one cast with mid-range power', () => {
  const results = casts(swing(4, 8));
  expect(results).toHaveLength(1);
  expect(results[0].power).toBeGreaterThan(0.4);
  expect(results[0].power).toBeLessThan(0.65);
});

test('a harder forward swing gives more power, clamped to 1', () => {
  const [soft] = casts(swing(4, 5));
  const [medium] = casts(swing(4, 8));
  const [hard] = casts(swing(4, 30));
  expect(soft.power).toBeGreaterThan(0);
  expect(medium.power).toBeGreaterThan(soft.power);
  expect(hard.power).toBe(1);
});

test('a still phone gives no cast', () => {
  expect(casts(rest(0, 5000))).toHaveLength(0);
  expect(casts(rest(0, 5000, createNoise()))).toHaveLength(0);
});

test('a forward-only swing gives no cast', () => {
  expect(casts([...rest(0, 304), ...pulse(304, 8, 208), ...rest(512, 1008)])).toHaveLength(0);
});

test('a back-swing alone gives no cast', () => {
  expect(casts([...rest(0, 304), ...pulse(304, -4, 256), ...rest(560, 1008)])).toHaveLength(0);
});

test('a forward swing that comes too late after the back-swing gives no cast', () => {
  expect(
    casts([...pulse(0, -4, 256), ...rest(256, 1200), ...pulse(1456, 8, 208), ...rest(1664, 1008)]),
  ).toHaveLength(0);
});

test('swings below the thresholds give no cast', () => {
  expect(casts(swing(1.5, 8))).toHaveLength(0); // back-swing too gentle
  expect(casts(swing(4, 3))).toHaveLength(0); // forward swing too gentle
});

test('a noisy swing still gives exactly one cast', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const results = casts(swing(4, 8, createNoise(seed)));
    expect(results).toHaveLength(1);
    expect(results[0].power).toBeGreaterThan(0.4);
    expect(results[0].power).toBeLessThan(0.65);
  }
});

test('two swings in a row give two casts', () => {
  const second = swing(4, 8).map((s) => ({ ...s, t: s.t + 1776 }));
  expect(casts([...swing(4, 8), ...second])).toHaveLength(2);
});

test('reset drops a back-swing that was already seen', () => {
  const detector = createCastDetector();
  for (const s of pulse(0, -4, 256)) detector.push(s);
  detector.reset();
  const results = [...pulse(256, 8, 208), ...rest(464, 496)].map((s) => detector.push(s));
  expect(results.filter(Boolean)).toHaveLength(0);
});
