import type { CastResult, MotionSample } from '../game/types';
import {
  CAST_BACK_RATE,
  CAST_FORWARD_RATE,
  CAST_MAX_RATE,
  CAST_RELEASE_FRACTION,
  CAST_WINDOW_MS,
} from './tuning';

// A cast is a back-swing (rx below -CAST_BACK_RATE) followed within CAST_WINDOW_MS by a
// forward swing (rx above CAST_FORWARD_RATE). It is reported once, when the forward swing
// has passed its peak, with power taken from that peak.
export function createCastDetector(): {
  push(s: MotionSample): CastResult | null;
  reset(): void;
} {
  let backAt: number | null = null; // time of the last back-swing sample
  let peak = 0; // peak forward rate; above 0 while a forward swing is being tracked

  function reset() {
    backAt = null;
    peak = 0;
  }

  return {
    push(s) {
      if (peak > 0) {
        if (s.rx > peak) {
          peak = s.rx;
        } else if (s.rx < peak * CAST_RELEASE_FRACTION) {
          const power = (peak - CAST_FORWARD_RATE) / (CAST_MAX_RATE - CAST_FORWARD_RATE);
          reset();
          return { power: Math.min(1, Math.max(0, power)) };
        }
        return null;
      }
      if (s.rx < -CAST_BACK_RATE) {
        backAt = s.t;
      } else if (backAt !== null) {
        if (s.t - backAt > CAST_WINDOW_MS) backAt = null;
        else if (s.rx > CAST_FORWARD_RATE) peak = s.rx;
      }
      return null;
    },
    reset,
  };
}
