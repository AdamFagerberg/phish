import type { MotionSample, StrokeReading } from '../../game/types';
import { createStrokeAnalyser } from '../strokeAnalyser';
import { createNoise, trace } from '../testing/traces';

const ACCEL_NOISE = 0.15; // m/s², about a hand-held phone at rest

type Axis = 'ax' | 'ay' | 'az';

// Back-and-forth movement at `hz` along one axis, with noise on all three.
function sway(hz: number, amplitude: number, durationMs: number, axis: Axis = 'ax', seed?: number): MotionSample[] {
  const noise = seed === undefined ? () => 0 : createNoise(seed);
  return trace(0, durationMs, (s) => {
    const values = { ax: noise() * ACCEL_NOISE, ay: noise() * ACCEL_NOISE, az: noise() * ACCEL_NOISE };
    values[axis] += amplitude * Math.sin(2 * Math.PI * hz * s);
    return values;
  });
}

function readings(samples: MotionSample[]): StrokeReading[] {
  const analyser = createStrokeAnalyser();
  return samples.map((s) => analyser.push(s));
}

// Readings after the first 1.5 s, once the window and the filter have filled.
function settled(samples: MotionSample[]): StrokeReading[] {
  return readings(samples).filter((_, i) => samples[i].t >= 1500);
}

const kinds = (list: StrokeReading[]) => [...new Set(list.map((r) => r.kind))];
const strokes = (list: StrokeReading[]) => list.filter((r) => r.stroke).length;

test('a 1 Hz sway is slow', () => {
  const result = settled(sway(1, 4, 6000));
  expect(kinds(result)).toEqual(['slow']);
  for (const r of result) {
    expect(r.strokeRate).toBeGreaterThanOrEqual(2);
    expect(r.strokeRate).toBeLessThanOrEqual(3);
    expect(r.energy).toBeLessThan(0.25);
  }
});

test('a 4 Hz shake is fast', () => {
  const result = settled(sway(4, 30, 6000));
  expect(kinds(result)).toEqual(['fast']);
  for (const r of result) {
    expect(r.strokeRate).toBeGreaterThanOrEqual(7);
    expect(r.strokeRate).toBeLessThanOrEqual(9);
    expect(r.energy).toBeGreaterThan(0.7);
  }
});

test('a still phone is still', () => {
  for (const samples of [sway(1, 0, 6000), sway(1, 0, 6000, 'ax', 1)]) {
    const result = readings(samples);
    expect(kinds(result)).toEqual(['still']);
    expect(strokes(result)).toBe(0);
    for (const r of result) {
      expect(r.strokeRate).toBe(0);
      expect(r.energy).toBeLessThan(0.05);
    }
  }
});

test('stroke fires once per reversal', () => {
  // 1 Hz for 6 s has 12 direction changes; the first only establishes the direction.
  expect(strokes(readings(sway(1, 4, 6000)))).toBe(11);
  // 4 Hz for 6 s has 48.
  expect(strokes(readings(sway(4, 30, 6000)))).toBe(47);
});

test('noise does not add or drop strokes or change the classification', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const slow = sway(1, 4, 6000, 'ax', seed);
    expect(strokes(readings(slow))).toBe(11);
    expect(kinds(settled(slow))).toEqual(['slow']);

    const fast = sway(4, 30, 6000, 'ax', seed);
    expect(strokes(readings(fast))).toBe(47);
    expect(kinds(settled(fast))).toEqual(['fast']);
  }
});

test('the movement can be along any axis', () => {
  for (const axis of ['ax', 'ay', 'az'] as const) {
    expect(kinds(settled(sway(1, 4, 6000, axis, 1)))).toEqual(['slow']);
    expect(kinds(settled(sway(4, 30, 6000, axis, 1)))).toEqual(['fast']);
  }
});

test('energy stays within 0–1 and rises with shake strength', () => {
  const mean = (list: StrokeReading[]) => list.reduce((sum, r) => sum + r.energy, 0) / list.length;
  const gentle = settled(sway(4, 10, 6000));
  const hard = settled(sway(4, 20, 6000));
  const extreme = readings(sway(4, 500, 6000));
  expect(mean(hard)).toBeGreaterThan(mean(gentle));
  for (const r of extreme) {
    expect(r.energy).toBeGreaterThanOrEqual(0);
    expect(r.energy).toBeLessThanOrEqual(1);
  }
  expect(extreme[extreme.length - 1].energy).toBe(1);
});

test('going from shaking to still returns to still within the window', () => {
  const shake = sway(4, 30, 3000);
  const rest = trace(3000, 3000, () => ({}));
  const result = readings([...shake, ...rest]);
  expect(result[result.length - 1]).toEqual({ kind: 'still', energy: expect.any(Number), strokeRate: 0, stroke: false });
  expect(result[result.length - 1].energy).toBeLessThan(0.01);
});

test('reset clears the history', () => {
  const analyser = createStrokeAnalyser();
  for (const s of sway(4, 30, 3000)) analyser.push(s);
  analyser.reset();
  expect(analyser.push({ t: 3000, ax: 0, ay: 0, az: 0, rx: 0, ry: 0, rz: 0, pitch: 0, roll: 0 })).toEqual({
    kind: 'still',
    energy: 0,
    strokeRate: 0,
    stroke: false,
  });
});
