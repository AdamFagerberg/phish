import { rollFish } from '../fish';
import { SPECIES } from '../species';
import { TIER_ODDS_STRONG_CAST, TIER_ODDS_WEAK_CAST } from '../tuning';
import type { Fish, Rng, Tier } from '../types';

// mulberry32
function seeded(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TIERS: Tier[] = ['common', 'uncommon', 'rare', 'legendary'];
const N = 10_000;
const tierOf = (f: Fish) => SPECIES.find((s) => s.id === f.speciesId)!.tier;

function sample(castPower: number, seed: number) {
  const rng = seeded(seed);
  const fish = Array.from({ length: N }, () => rollFish(castPower, rng));
  const share = Object.fromEntries(TIERS.map((t) => [t, fish.filter((f) => tierOf(f) === t).length / N]));
  const meanSize = fish.reduce((sum, f) => sum + f.sizeFactor, 0) / N;
  return { fish, share, meanSize };
}

test('tier odds tables each sum to 1', () => {
  for (const odds of [TIER_ODDS_WEAK_CAST, TIER_ODDS_STRONG_CAST]) {
    expect(TIERS.reduce((sum, t) => sum + odds[t], 0)).toBeCloseTo(1);
  }
});

test('10 000 rolls match the tier odds at weak, half and full cast power', () => {
  const weak = sample(0, 1).share;
  const half = sample(0.5, 2).share;
  const strong = sample(1, 3).share;
  for (const t of TIERS) {
    expect(Math.abs(weak[t] - TIER_ODDS_WEAK_CAST[t])).toBeLessThan(0.015);
    expect(Math.abs(strong[t] - TIER_ODDS_STRONG_CAST[t])).toBeLessThan(0.015);
    expect(Math.abs(half[t] - (TIER_ODDS_WEAK_CAST[t] + TIER_ODDS_STRONG_CAST[t]) / 2)).toBeLessThan(0.015);
  }
  expect(weak.common).toBeGreaterThan(weak.uncommon);
  expect(weak.uncommon).toBeGreaterThan(weak.rare);
  expect(weak.rare).toBeGreaterThan(weak.legendary);
});

test('higher cast power shifts the odds upward', () => {
  const weak = sample(0, 4);
  const strong = sample(1, 4);
  expect(strong.share.common).toBeLessThan(weak.share.common);
  expect(strong.share.rare).toBeGreaterThan(weak.share.rare);
  expect(strong.share.legendary).toBeGreaterThan(weak.share.legendary);
  expect(strong.meanSize).toBeGreaterThan(weak.meanSize + 0.05);
});

test('weight is inside the species range and every species turns up', () => {
  const { fish } = sample(1, 5);
  for (const f of fish) {
    const s = SPECIES.find((sp) => sp.id === f.speciesId)!;
    expect(f.weightKg).toBeGreaterThanOrEqual(s.minKg);
    expect(f.weightKg).toBeLessThanOrEqual(s.maxKg);
  }
  expect(new Set(fish.map((f) => f.speciesId)).size).toBe(SPECIES.length);
});

test('sizeFactor is 0–1 and consistent across species', () => {
  const { fish } = sample(1, 6);
  for (const f of fish) {
    expect(f.sizeFactor).toBeGreaterThanOrEqual(0);
    expect(f.sizeFactor).toBeLessThanOrEqual(1);
    if (tierOf(f) === 'legendary') expect(f.sizeFactor).toBeGreaterThan(0.8);
    if (tierOf(f) === 'common') expect(f.sizeFactor).toBeLessThan(0.4);
  }
  // the heavier fish always has the larger sizeFactor, whatever the species
  const sorted = [...fish].sort((a, b) => a.weightKg - b.weightKg);
  for (let i = 1; i < sorted.length; i++) {
    expect(sorted[i].sizeFactor).toBeGreaterThanOrEqual(sorted[i - 1].sizeFactor);
  }
});

test('most fish are small', () => {
  const { fish } = sample(0, 7);
  expect(fish.filter((f) => f.sizeFactor < 0.35).length / N).toBeGreaterThan(0.6);
});
