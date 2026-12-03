import type { MotionSample } from '../../game/types';

// Synthetic sensor traces for the motion tests.

export const STEP_MS = 16;

// Deterministic noise so the tests are repeatable. Roughly normal, standard deviation 1.
export function createNoise(seed = 1): () => number {
  let x = seed;
  const uniform = () => {
    x = (x * 1664525 + 1013904223) % 4294967296;
    return x / 4294967296;
  };
  return () => (uniform() + uniform() + uniform() + uniform() - 2) * Math.sqrt(3);
}

type Values = Partial<Omit<MotionSample, 't'>>;

// Samples every STEP_MS from startMs (inclusive) for durationMs. `at` gets the time in
// seconds since startMs.
export function trace(startMs: number, durationMs: number, at: (seconds: number) => Values): MotionSample[] {
  const samples: MotionSample[] = [];
  for (let ms = 0; ms < durationMs; ms += STEP_MS) {
    samples.push({ t: startMs + ms, ax: 0, ay: 0, az: 0, rx: 0, ry: 0, rz: 0, pitch: 0, roll: 0, ...at(ms / 1000) });
  }
  return samples;
}
