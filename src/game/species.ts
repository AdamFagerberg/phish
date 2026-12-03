import type { Species } from './types';

// The 8 species (PLAN.md section 2). Read-only for Phase 1 agents.
export const SPECIES: Species[] = [
  { id: 'pebble-minnow', name: 'Pebble Minnow', tier: 'common', model: 'small', tint: '#9FB4C7', minKg: 0.1, maxKg: 0.4 },
  { id: 'reed-darter', name: 'Reed Darter', tier: 'common', model: 'small', tint: '#7FC96B', minKg: 0.2, maxKg: 0.7 },
  { id: 'sandfin', name: 'Sandfin', tier: 'common', model: 'small', tint: '#E8C66A', minKg: 0.3, maxKg: 1.0 },
  { id: 'coral-snapjaw', name: 'Coral Snapjaw', tier: 'uncommon', model: 'medium', tint: '#F2765A', minKg: 1.0, maxKg: 3.0 },
  { id: 'lagoon-striper', name: 'Lagoon Striper', tier: 'uncommon', model: 'medium', tint: '#3FB8C4', minKg: 1.5, maxKg: 4.5 },
  { id: 'dusk-lanternfish', name: 'Dusk Lanternfish', tier: 'rare', model: 'medium', tint: '#8A63D2', minKg: 4.0, maxKg: 9.0 },
  { id: 'ironback-grouper', name: 'Ironback Grouper', tier: 'rare', model: 'large', tint: '#5E7A8C', minKg: 8.0, maxKg: 20.0 },
  { id: 'sunscale-leviathan', name: 'Sunscale Leviathan', tier: 'legendary', model: 'large', tint: '#FFB52E', minKg: 30.0, maxKg: 80.0 },
];
