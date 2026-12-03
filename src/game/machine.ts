import { rollFish } from './fish';
import * as T from './tuning';
import type { GameEvent, GameState, Rng } from './types';

export const initialState: GameState = {
  phase: 'idle',
  castPower: 0,
  bobberDistance: 0,
  reelProgress: 0,
  fish: null,
  running: false,
  phaseTime: 0,
  biteTimer: 0,
  runTimer: 0,
  hookDistance: 0,
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const rollBiteTime = (rng: Rng) => lerp(T.BITE_TIME_MIN, T.BITE_TIME_MAX, rng());
const rollRunGap = (rng: Rng) => lerp(T.RUN_GAP_MIN, T.RUN_GAP_MAX, rng());

export function reduce(state: GameState, event: GameEvent, rng: Rng): GameState {
  switch (state.phase) {
    case 'idle':
      return event.type === 'ARM' ? { ...initialState, phase: 'casting' } : state;

    case 'casting': {
      if (event.type === 'CAST') {
        if (event.power < T.MIN_CAST_POWER) return initialState;
        const castPower = Math.min(1, event.power);
        return {
          ...initialState,
          phase: 'luring',
          castPower,
          bobberDistance: lerp(T.MIN_CAST_DISTANCE, 1, castPower),
          fish: rollFish(castPower, rng),
          biteTimer: rollBiteTime(rng),
        };
      }
      if (event.type === 'TICK') {
        const phaseTime = state.phaseTime + event.dt;
        return phaseTime >= T.CAST_TIMEOUT ? initialState : { ...state, phaseTime };
      }
      return state;
    }

    case 'luring': {
      if (event.type !== 'TICK') return state;
      const { stroke, dt } = event;
      let biteTimer = state.biteTimer - dt;
      let bobberDistance = state.bobberDistance;
      if (stroke.kind === 'fast') {
        biteTimer = rollBiteTime(rng); // spooked
      } else if (stroke.kind === 'slow' && stroke.stroke) {
        biteTimer -= T.LURE_STROKE_BITE_BONUS;
        bobberDistance -= T.LURE_STROKE_PULL;
      }
      // Checked before the bite: a stroke can do both at once, and a fish hooked at or past the dock
      // would carry a zero or negative bobberDistance through the whole fight.
      if (bobberDistance <= 0) return initialState;
      if (biteTimer <= 0) {
        return {
          ...state,
          phase: 'reeling',
          bobberDistance,
          reelProgress: T.REEL_START_PROGRESS,
          phaseTime: 0,
          biteTimer: 0,
          runTimer: rollRunGap(rng),
          hookDistance: bobberDistance,
        };
      }
      return { ...state, biteTimer, bobberDistance };
    }

    case 'reeling': {
      if (event.type !== 'TICK' || !state.fish) return state;
      const { stroke, dt } = event;
      const size = state.fish.sizeFactor;
      const phaseTime = state.phaseTime + dt;

      let { running, runTimer } = state;
      if (size >= T.RUN_MIN_SIZE_FACTOR) {
        runTimer -= dt;
        if (runTimer <= 0) {
          running = !running;
          runTimer = running ? T.RUN_DURATION : rollRunGap(rng);
        }
      }

      const gain =
        stroke.kind === 'fast'
          ? stroke.energy * T.REEL_GAIN_PER_SEC * lerp(T.REEL_GAIN_SCALE_SMALL, T.REEL_GAIN_SCALE_LARGE, size)
          : 0;
      const drain =
        phaseTime < T.REEL_GRACE
          ? 0
          : lerp(T.REEL_DRAIN_SMALL, T.REEL_DRAIN_LARGE, size) * (running ? T.RUN_DRAIN_MULTIPLIER : 1);
      const reelProgress = state.reelProgress + (gain - drain) * dt;

      if (reelProgress >= 1) {
        return { ...state, phase: 'caught', reelProgress: 1, bobberDistance: 0, running: false, phaseTime: 0 };
      }
      if (reelProgress <= 0) {
        return { ...state, phase: 'escaped', reelProgress: 0, running: false, phaseTime: 0 };
      }
      // Continuous at the bite, 0 when landed; the fish pulls back out as progress drains.
      const bobberDistance = Math.min(1, (state.hookDistance * (1 - reelProgress)) / (1 - T.REEL_START_PROGRESS));
      return { ...state, reelProgress, bobberDistance, running, runTimer, phaseTime };
    }

    case 'caught':
    case 'escaped':
      return event.type === 'CONTINUE' ? initialState : state;
  }
}
