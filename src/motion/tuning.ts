// Tunable numbers for src/motion (owned by package A). See PLAN.md section 3.
// Starting values, untested on a real device: Phase 3 tunes them by feel.

// --- Sensor ---

// DeviceMotion update interval (ms). 16 ms is about 60 Hz.
export const SAMPLE_INTERVAL_MS = 16;

// --- Cast detector (rotation rate about the device x-axis, rad/s) ---

// Back-swing: rx must go below minus this. Lower = easier to arm, more accidental casts.
export const CAST_BACK_RATE = 2;
// Forward swing: rx must exceed this to count as a cast. Reachable with a wrist flick.
export const CAST_FORWARD_RATE = 3.5;
// Peak forward rate that gives power 1. Power is 0 at CAST_FORWARD_RATE and linear between.
export const CAST_MAX_RATE = 12;
// The forward swing must start within this long (ms) after the back-swing ends.
export const CAST_WINDOW_MS = 800;
// The cast is released when rx drops below this fraction of its forward peak.
export const CAST_RELEASE_FRACTION = 0.5;

// --- Stroke analyser (gravity-free acceleration, m/s²) ---

// Sliding window (ms) for the dominant axis and for counting reversals.
export const STROKE_WINDOW_MS = 1000;
// Time constant (ms) of the low-pass filter on acceleration magnitude. Higher = smoother, laggier energy.
export const ENERGY_TAU_MS = 300;
// Filtered acceleration magnitude that maps to energy 1 (a hard shake).
export const ENERGY_FULL_ACCEL = 20;
// A reversal needs the dominant-axis acceleration to cross from beyond +this to beyond -this
// (or back). Must sit above hand tremor and sensor noise.
export const REVERSAL_HYSTERESIS = 0.5;

// Classification. Rates are reversals per second: two per full back-and-forth cycle,
// so 1 Hz of sway = 2. Anything that is neither slow nor fast reads as 'still'.
// slow: about 0.5–1.5 Hz with low energy.
export const SLOW_MIN_RATE = 1;
export const SLOW_MAX_RATE = 3.5;
export const SLOW_MAX_ENERGY = 0.35;
// fast: about 2.5 Hz and up with high energy.
export const FAST_MIN_RATE = 5;
export const FAST_MIN_ENERGY = 0.25;
