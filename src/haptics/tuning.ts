// Tunable numbers for src/haptics (owned by package C). See PLAN.md section 2.
// Starting values only: real-device feel is tuned in Phase 3.

/** [value for the smallest fish (sizeFactor 0), value for the largest (sizeFactor 1)] */
export type Range = readonly [number, number];

// --- Bite (one-off burst when the fish strikes) ---

/** Total length of the bite burst. Android: one continuous buzz of this length. */
export const BITE_DURATION_MS: Range = [300, 1500];
/** iOS: gap between impact pulses inside the bite burst. */
export const BITE_PULSE_INTERVAL_MS: Range = [70, 40];
/** iOS: from this sizeFactor up, the bite also fires the ~400 ms system buzz. */
export const BITE_BUZZ_MIN_SIZE = 0.6;

// --- Fight (looping pulse train while reeling) ---

/** Time from one pulse to the next. */
export const FIGHT_INTERVAL_MS: Range = [180, 50];
/** Irregularity: each interval varies by ± this fraction. Small fish tick evenly, big fish thrash. */
export const FIGHT_JITTER: Range = [0, 0.35];
/** iOS: sizeFactor below the first value is a Light impact, below the second Medium, otherwise Heavy. */
export const STYLE_THRESHOLDS: Range = [0.34, 0.67];

// --- Run (frantic mode during a fish run) ---

/** Fight interval is multiplied by this during a run. */
export const RUN_INTERVAL_FACTOR = 0.5;
/** Jitter fraction during a run, whatever the fish size. */
export const RUN_JITTER = 0.5;
/** Fastest pulse interval we ever ask for; shorter pulses blur together. */
export const MIN_INTERVAL_MS = 30;

// --- Android (Vibration pattern: no amplitude control, only on/off durations) ---

/** Motor-on time per pulse. Longer feels heavier. */
export const ANDROID_PULSE_ON_MS: Range = [15, 25];
/** Shortest motor-off gap, so pulses stay separate. */
export const ANDROID_MIN_OFF_MS = 10;
/** Pulses in the repeating pattern. Jitter is baked into this many pulses, then loops. */
export const ANDROID_PATTERN_PULSES = 8;
