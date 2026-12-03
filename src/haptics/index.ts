// Haptics interface from PLAN.md section 4.
// iOS: timer-driven impact pulses. Android: Vibration patterns. Maths lives in ./patterns.
import * as Haptics from 'expo-haptics';
import { Platform, Vibration } from 'react-native';

import {
  androidFightPattern,
  biteDurationMs,
  biteHasBuzz,
  bitePulseIntervalMs,
  fightDelayMs,
  impactStyle,
} from './patterns';

let timer: ReturnType<typeof setTimeout> | null = null;
let fight: { sizeFactor: number; running: boolean } | null = null;

// Devices without a haptic engine reject; there is nothing useful to do about it.
const ignore = () => {};

function pulse(style: Haptics.ImpactFeedbackStyle) {
  Haptics.impactAsync(style).catch(ignore);
}

function vibrateFightPattern() {
  if (!fight) return;
  Vibration.vibrate(androidFightPattern(fight.sizeFactor, fight.running, Math.random), true);
}

/** Lure stroke feedback. */
export function tick(): void {
  pulse(Haptics.ImpactFeedbackStyle.Light);
}

/** One-off burst when the fish strikes. Replaces anything already playing. */
export function bite(sizeFactor: number): void {
  stop();
  if (Platform.OS === 'android') {
    Vibration.vibrate(Math.round(biteDurationMs(sizeFactor)));
    return;
  }
  if (biteHasBuzz(sizeFactor)) Vibration.vibrate();
  const style = impactStyle(sizeFactor);
  const interval = bitePulseIntervalMs(sizeFactor);
  let remaining = biteDurationMs(sizeFactor);
  const step = () => {
    pulse(style);
    remaining -= interval;
    timer = remaining > 0 ? setTimeout(step, interval) : null;
  };
  step();
}

/** Looping pulse train while reeling. Replaces anything already playing. */
export function startFight(sizeFactor: number): void {
  stop();
  fight = { sizeFactor, running: false };
  if (Platform.OS === 'android') {
    vibrateFightPattern();
    return;
  }
  const step = () => {
    if (!fight) return;
    // Runs use the sharp Rigid impact so they stand out even on a fish that is already Heavy.
    pulse(fight.running ? Haptics.ImpactFeedbackStyle.Rigid : impactStyle(fight.sizeFactor));
    timer = setTimeout(step, fightDelayMs(fight.sizeFactor, fight.running, Math.random()));
  };
  step();
}

/** Frantic mode during a fish run. No effect unless a fight is playing. */
export function setRun(active: boolean): void {
  if (!fight || fight.running === active) return;
  fight.running = active;
  // iOS picks the change up on its next pulse; Android needs a new pattern.
  if (Platform.OS === 'android') vibrateFightPattern();
}

/** Silences everything. Safe to call at any time, any number of times. */
export function stop(): void {
  if (timer !== null) clearTimeout(timer);
  timer = null;
  fight = null;
  Vibration.cancel();
}

export function success(): void {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(ignore);
}

export function fail(): void {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(ignore);
}
