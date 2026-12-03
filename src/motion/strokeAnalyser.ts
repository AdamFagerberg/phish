import type { MotionSample, StrokeKind, StrokeReading } from '../game/types';
import {
  ENERGY_FULL_ACCEL,
  ENERGY_TAU_MS,
  FAST_MIN_ENERGY,
  FAST_MIN_RATE,
  REVERSAL_HYSTERESIS,
  SLOW_MAX_ENERGY,
  SLOW_MAX_RATE,
  SLOW_MIN_RATE,
  STROKE_WINDOW_MS,
} from './tuning';

const AXES = ['ax', 'ay', 'az'] as const;

// Works from sample timestamps, so an uneven sample rate is fine.
export function createStrokeAnalyser(): {
  push(s: MotionSample): StrokeReading;
  reset(): void;
} {
  let recent: MotionSample[] = []; // samples inside the window
  let reversals: number[] = []; // times of reversals inside the window
  let signs = [0, 0, 0]; // last direction per axis (-1, 0 = unknown, 1), with hysteresis
  let filtered = 0; // low-passed acceleration magnitude, m/s²
  let lastT: number | null = null;

  return {
    push(s) {
      const dt = lastT === null ? 0 : Math.max(0, s.t - lastT);
      lastT = s.t;
      filtered += (Math.hypot(s.ax, s.ay, s.az) - filtered) * (1 - Math.exp(-dt / ENERGY_TAU_MS));
      const energy = Math.min(1, filtered / ENERGY_FULL_ACCEL);

      const windowStart = s.t - STROKE_WINDOW_MS;
      recent.push(s);
      while (recent[0].t <= windowStart) recent.shift();
      while (reversals.length > 0 && reversals[0] <= windowStart) reversals.shift();

      // Dominant axis: the one carrying the most acceleration over the window.
      let dominant = 0;
      let best = -1;
      AXES.forEach((axis, i) => {
        let sum = 0;
        for (const r of recent) sum += r[axis] * r[axis];
        if (sum > best) {
          best = sum;
          dominant = i;
        }
      });

      let stroke = false;
      AXES.forEach((axis, i) => {
        const v = s[axis];
        const sign = v > REVERSAL_HYSTERESIS ? 1 : v < -REVERSAL_HYSTERESIS ? -1 : signs[i];
        if (sign !== signs[i]) {
          if (signs[i] !== 0 && i === dominant) stroke = true;
          signs[i] = sign;
        }
      });
      if (stroke) reversals.push(s.t);
      const strokeRate = (reversals.length * 1000) / STROKE_WINDOW_MS;

      let kind: StrokeKind = 'still';
      if (strokeRate >= FAST_MIN_RATE && energy >= FAST_MIN_ENERGY) kind = 'fast';
      else if (strokeRate >= SLOW_MIN_RATE && strokeRate <= SLOW_MAX_RATE && energy <= SLOW_MAX_ENERGY) kind = 'slow';

      return { kind, energy, strokeRate, stroke };
    },
    reset() {
      recent = [];
      reversals = [];
      signs = [0, 0, 0];
      filtered = 0;
      lastT = null;
    },
  };
}
