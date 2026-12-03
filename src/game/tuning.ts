// Tunable numbers for src/game (owned by package B). See PLAN.md section 2.
// All are starting values for on-device tuning. Times are in seconds.
import type { Tier } from './types';

// --- Fish roll ---
// Chance of each tier at cast power 0 and at cast power 1 (linear in between). Each sums to 1.
export const TIER_ODDS_WEAK_CAST: Record<Tier, number> = { common: 0.7, uncommon: 0.22, rare: 0.07, legendary: 0.01 };
export const TIER_ODDS_STRONG_CAST: Record<Tier, number> = { common: 0.4, uncommon: 0.35, rare: 0.19, legendary: 0.06 };
// Weight within a species' range = rng ^ this. Above 1 skews toward the light end.
export const WEIGHT_SKEW = 2;

// --- Casting ---
export const MIN_CAST_POWER = 0.15; // casts weaker than this return to idle
export const CAST_TIMEOUT = 5; // no swing within this long after arming → idle
export const MIN_CAST_DISTANCE = 0.3; // bobberDistance for a power-0 cast; power 1 lands at 1

// --- Luring ---
export const BITE_TIME_MIN = 4; // bite timer is rolled uniformly between these
export const BITE_TIME_MAX = 10;
export const LURE_STROKE_PULL = 0.03; // bobberDistance lost per slow stroke
export const LURE_STROKE_BITE_BONUS = 0.4; // bite timer cut per slow stroke

// --- Reeling ---
export const REEL_START_PROGRESS = 0.3; // reelProgress at the bite
export const REEL_GRACE = 1; // no drain for this long after the bite
export const REEL_GAIN_PER_SEC = 0.8; // progress per second at energy 1 while `fast`, before size scaling
export const REEL_GAIN_SCALE_SMALL = 1.0; // gain multiplier at sizeFactor 0
export const REEL_GAIN_SCALE_LARGE = 0.35; // gain multiplier at sizeFactor 1
export const REEL_DRAIN_SMALL = 0.04; // progress drained per second at sizeFactor 0
export const REEL_DRAIN_LARGE = 0.18; // progress drained per second at sizeFactor 1

// --- Fish runs ---
export const RUN_MIN_SIZE_FACTOR = 0.5; // only fish at least this big make runs
export const RUN_GAP_MIN = 3; // time between runs is rolled uniformly between these
export const RUN_GAP_MAX = 5;
export const RUN_DURATION = 2; // length of one run
export const RUN_DRAIN_MULTIPLIER = 2; // drain multiplier during a run
