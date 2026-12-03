import { SPECIES } from './species';
import { TIER_ODDS_STRONG_CAST, TIER_ODDS_WEAK_CAST, WEIGHT_SKEW } from './tuning';
import type { Fish, Rng, Tier } from './types';

const TIERS: Tier[] = ['common', 'uncommon', 'rare', 'legendary'];

// sizeFactor is the fish's weight on a log scale spanning every species:
// the lightest possible fish is 0, the heaviest is 1.
const LOG_MIN = Math.log(Math.min(...SPECIES.map((s) => s.minKg)));
const LOG_MAX = Math.log(Math.max(...SPECIES.map((s) => s.maxKg)));

export function rollFish(castPower: number, rng: Rng): Fish {
  const power = Math.min(1, Math.max(0, castPower));
  let r = rng();
  let tier: Tier = 'common';
  for (const t of TIERS) {
    tier = t;
    r -= TIER_ODDS_WEAK_CAST[t] + (TIER_ODDS_STRONG_CAST[t] - TIER_ODDS_WEAK_CAST[t]) * power;
    if (r < 0) break;
  }

  const candidates = SPECIES.filter((s) => s.tier === tier);
  const species = candidates[Math.min(candidates.length - 1, Math.floor(rng() * candidates.length))];
  const raw = species.minKg + (species.maxKg - species.minKg) * Math.pow(rng(), WEIGHT_SKEW);
  const weightKg = Math.round(raw * 100) / 100;
  const sizeFactor = (Math.log(weightKg) - LOG_MIN) / (LOG_MAX - LOG_MIN);

  return { speciesId: species.id, weightKg, sizeFactor };
}
