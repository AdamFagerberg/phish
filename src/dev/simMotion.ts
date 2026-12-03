// Dev only: synthetic motion samples, because emulators cannot be swung. It is a drop-in for
// `subscribeMotion`, so the samples run through the same detectors and reducer as real ones.
// Loaded only under `__DEV__` (see app/index.tsx); never part of a release bundle.
import type { MotionSample } from '../game/types';
import { CAST_BACK_RATE, CAST_FORWARD_RATE, CAST_MAX_RATE, SAMPLE_INTERVAL_MS } from '../motion/tuning';

export type SimStroke = 'still' | 'slow' | 'fast';
export type SimCast = { ageMs: number; power: number };

// A sway the analyser reads as `slow`, and a shake it reads as `fast` (frequency Hz, peak m/s²).
const STROKES = { slow: { hz: 1, accel: 2 }, fast: { hz: 4, accel: 25 } };
// The cast: a back-swing, then a forward swing held at the peak rate that gives `power`.
const CAST_BACK_MS = 150;
const CAST_FORWARD_MS = 100;
/** Total length of a simulated cast, including the rod settling afterwards. */
export const CAST_TOTAL_MS = 600;

/** The sample at time `t` (ms) for the held stroke and the cast in progress, if any. */
export function simSample(t: number, stroke: SimStroke, cast: SimCast | null): MotionSample {
  const sample: MotionSample = { t, ax: 0, ay: 0, az: 0, rx: 0, ry: 0, rz: 0, pitch: 0, roll: 0 };
  if (stroke !== 'still') {
    const { hz, accel } = STROKES[stroke];
    sample.ax = accel * Math.sin((2 * Math.PI * hz * t) / 1000);
  }
  if (cast) {
    const age = cast.ageMs;
    const forwardEnd = CAST_BACK_MS + CAST_FORWARD_MS;
    if (age < CAST_BACK_MS) {
      sample.rx = -(CAST_BACK_RATE + 1);
      sample.pitch = (-0.7 * age) / CAST_BACK_MS;
    } else if (age < forwardEnd) {
      sample.rx = CAST_FORWARD_RATE + cast.power * (CAST_MAX_RATE - CAST_FORWARD_RATE);
      sample.pitch = -0.7 + (1.2 * (age - CAST_BACK_MS)) / CAST_FORWARD_MS;
    } else if (age < CAST_TOTAL_MS) {
      sample.pitch = 0.5 * (1 - (age - forwardEnd) / (CAST_TOTAL_MS - forwardEnd));
    }
  }
  return sample;
}

let stroke: SimStroke = 'still';
let cast: { at: number; power: number } | null = null;

export function setSimStroke(next: SimStroke): void {
  stroke = next;
}

export function simCast(power: number): void {
  cast = { at: Date.now(), power };
}

/** Same contract as `subscribeMotion`. */
export function subscribeSim(onSample: (s: MotionSample) => void): () => void {
  const timer = setInterval(() => {
    const t = Date.now();
    if (cast && t - cast.at >= CAST_TOTAL_MS) cast = null;
    onSample(simSample(t, stroke, cast && { ageMs: t - cast.at, power: cast.power }));
  }, SAMPLE_INTERVAL_MS);
  return () => clearInterval(timer);
}
