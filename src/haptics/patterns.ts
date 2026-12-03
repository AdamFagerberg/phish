// Pure pattern maths: sizeFactor → durations, intervals, styles. No timers, no native calls.
import { ImpactFeedbackStyle } from 'expo-haptics';

import * as T from './tuning';

function lerp([small, large]: T.Range, sizeFactor: number): number {
  const s = Math.min(1, Math.max(0, sizeFactor));
  return small + (large - small) * s;
}

export function biteDurationMs(sizeFactor: number): number {
  return lerp(T.BITE_DURATION_MS, sizeFactor);
}

export function bitePulseIntervalMs(sizeFactor: number): number {
  return lerp(T.BITE_PULSE_INTERVAL_MS, sizeFactor);
}

export function biteHasBuzz(sizeFactor: number): boolean {
  return sizeFactor >= T.BITE_BUZZ_MIN_SIZE;
}

export function impactStyle(sizeFactor: number): ImpactFeedbackStyle {
  if (sizeFactor < T.STYLE_THRESHOLDS[0]) return ImpactFeedbackStyle.Light;
  if (sizeFactor < T.STYLE_THRESHOLDS[1]) return ImpactFeedbackStyle.Medium;
  return ImpactFeedbackStyle.Heavy;
}

export function fightIntervalMs(sizeFactor: number, running: boolean): number {
  const base = lerp(T.FIGHT_INTERVAL_MS, sizeFactor);
  return running ? Math.max(T.MIN_INTERVAL_MS, base * T.RUN_INTERVAL_FACTOR) : base;
}

export function fightJitter(sizeFactor: number, running: boolean): number {
  return running ? T.RUN_JITTER : lerp(T.FIGHT_JITTER, sizeFactor);
}

/** Delay until the next fight pulse. `rnd` is uniform 0–1; 0.5 gives the exact interval. */
export function fightDelayMs(sizeFactor: number, running: boolean, rnd: number): number {
  return fightIntervalMs(sizeFactor, running) * (1 + fightJitter(sizeFactor, running) * (2 * rnd - 1));
}

/** Android `Vibration.vibrate(pattern, true)` pattern: [wait, on, off, on, off, ...]. */
export function androidFightPattern(sizeFactor: number, running: boolean, rng: () => number): number[] {
  const on = Math.round(lerp(T.ANDROID_PULSE_ON_MS, sizeFactor));
  const pattern = [0];
  for (let i = 0; i < T.ANDROID_PATTERN_PULSES; i++) {
    const off = Math.round(fightDelayMs(sizeFactor, running, rng())) - on;
    pattern.push(on, Math.max(T.ANDROID_MIN_OFF_MS, off));
  }
  return pattern;
}
