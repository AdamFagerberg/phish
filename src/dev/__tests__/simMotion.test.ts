import type { CastResult, StrokeKind } from '../../game/types';
import { MIN_CAST_POWER } from '../../game/tuning';
import { createCastDetector, createStrokeAnalyser } from '../../motion';
import { CAST_TOTAL_MS, simSample, type SimStroke } from '../simMotion';

const STEP_MS = 16;

// The simulated samples only make sense if the real detectors read them as intended.

function kindAfter(stroke: SimStroke, seconds: number): StrokeKind {
  const analyser = createStrokeAnalyser();
  let kind: StrokeKind = 'still';
  for (let t = 0; t < seconds * 1000; t += STEP_MS) kind = analyser.push(simSample(t, stroke, null)).kind;
  return kind;
}

function castWith(power: number): CastResult[] {
  const detector = createCastDetector();
  const casts: CastResult[] = [];
  for (let age = 0; age < CAST_TOTAL_MS + 500; age += STEP_MS) {
    const result = detector.push(simSample(1000 + age, 'still', age < CAST_TOTAL_MS ? { ageMs: age, power } : null));
    if (result) casts.push(result);
  }
  return casts;
}

test('held strokes classify as intended', () => {
  expect(kindAfter('still', 3)).toBe('still');
  expect(kindAfter('slow', 3)).toBe('slow');
  expect(kindAfter('fast', 3)).toBe('fast');
});

test('a simulated cast is detected once, with the chosen power', () => {
  for (const power of [0.1, 0.4, 1]) {
    const casts = castWith(power);
    expect(casts).toHaveLength(1);
    expect(casts[0].power).toBeCloseTo(power, 5);
  }
  expect(castWith(0.1)[0].power).toBeLessThan(MIN_CAST_POWER);
});
