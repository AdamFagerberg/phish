import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import * as haptics from '../haptics';
import { biteDurationMs } from '../haptics/patterns';
import { createCastDetector, createStrokeAnalyser, subscribeMotion } from '../motion';
import { useCatches } from '../store';
import { diffEffects, isNewRecord, type Effect } from './effects';
import { initialState, reduce } from './machine';
import type { Fish, GameEvent, GameState, MotionSample, Phase, RodPose, StrokeReading } from './types';

/** Longest step one TICK may carry (s). Sensor hiccups and resumes never jump the timers. */
const MAX_DT = 0.1;
/** How often the reel meter is redrawn while reeling (ms). The scene itself reads the ref. */
const UI_INTERVAL_MS = 100;
/** `haptics.stop()` cancels the vibrator; the catch / escape buzz waits this long so it survives. */
const RESULT_HAPTIC_DELAY_MS = 80;

/** What the React UI needs. Changes on phase and run changes, and about 10 times a second while reeling. */
export type GameUi = { phase: Phase; fish: Fish | null; reelProgress: number; running: boolean; isRecord: boolean };

const IDLE_UI: GameUi = { phase: 'idle', fish: null, reelProgress: 0, running: false, isRecord: false };

/**
 * The game loop: motion samples → cast detector + stroke analyser → reducer → side effects.
 * `state` and `rod` are refs for the Scene to read every frame. `source` is replaceable so a
 * dev build can feed synthetic samples through the same pipeline.
 */
export function useGame(source: typeof subscribeMotion = subscribeMotion) {
  const state = useRef<GameState>(initialState);
  const rod = useRef<RodPose>({ pitch: 0, roll: 0 });
  const [ui, setUi] = useState<GameUi>(IDLE_UI);
  const dispatchRef = useRef<(event: GameEvent) => void>(() => {});

  useEffect(() => {
    const castDetector = createCastDetector();
    const strokeAnalyser = createStrokeAnalyser();
    let lastT: number | null = null;
    let paused = false;
    let hapticTimer: ReturnType<typeof setTimeout> | null = null;
    let isRecord = false;
    let shown = IDLE_UI;
    let shownAt = 0;

    const later = (fn: () => void, ms: number) => {
      if (hapticTimer !== null) clearTimeout(hapticTimer);
      hapticTimer = setTimeout(fn, ms);
    };
    const silence = () => {
      if (hapticTimer !== null) clearTimeout(hapticTimer);
      hapticTimer = null;
      haptics.stop();
    };

    const run = (effect: Effect) => {
      switch (effect.type) {
        case 'resetCast':
          return castDetector.reset();
        case 'tick':
          return haptics.tick();
        case 'bite':
          haptics.bite(effect.sizeFactor);
          // startFight replaces whatever is playing, so it waits for the bite burst to finish.
          return later(() => haptics.startFight(effect.sizeFactor), biteDurationMs(effect.sizeFactor));
        case 'setRun':
          return haptics.setRun(effect.active);
        case 'stopHaptics':
          return silence();
        case 'success':
          return later(haptics.success, RESULT_HAPTIC_DELAY_MS);
        case 'fail':
          return later(haptics.fail, RESULT_HAPTIC_DELAY_MS);
        case 'saveCatch': {
          const { records, addCatch } = useCatches.getState();
          isRecord = isNewRecord(records, effect.fish);
          return addCatch({ speciesId: effect.fish.speciesId, weightKg: effect.fish.weightKg, caughtAt: Date.now() });
        }
      }
    };

    const show = (s: GameState) => {
      const now = Date.now();
      const due = s.phase === 'reeling' && now - shownAt >= UI_INTERVAL_MS;
      if (s.phase === shown.phase && s.running === shown.running && !due) return;
      shown = { phase: s.phase, fish: s.fish, reelProgress: s.reelProgress, running: s.running, isRecord };
      shownAt = now;
      setUi(shown);
    };

    const dispatch = (event: GameEvent, stroke?: StrokeReading) => {
      const prev = state.current;
      const next = reduce(prev, event, Math.random);
      if (next === prev) return;
      state.current = next;
      diffEffects(prev, next, stroke).forEach(run);
      show(next);
    };
    dispatchRef.current = dispatch;

    const onSample = (sample: MotionSample) => {
      if (paused) return;
      rod.current.pitch = sample.pitch;
      rod.current.roll = sample.roll;
      const dt = lastT === null ? 0 : Math.min(Math.max((sample.t - lastT) / 1000, 0), MAX_DT);
      lastT = sample.t;
      const stroke = strokeAnalyser.push(sample);
      if (state.current.phase === 'casting') {
        const cast = castDetector.push(sample);
        if (cast) dispatch({ type: 'CAST', power: cast.power });
      }
      dispatch({ type: 'TICK', dt, stroke }, stroke);
    };

    // Back to idle with everything quiet. A round in progress is dropped rather than left to
    // be won or lost while nobody is playing.
    const toIdle = () => {
      silence();
      state.current = initialState;
      show(initialState);
    };

    const unsubscribe = source(onSample);
    const appState = AppState.addEventListener('change', (status) => {
      paused = status !== 'active';
      if (paused) {
        toIdle();
      } else {
        lastT = null;
        strokeAnalyser.reset();
        castDetector.reset();
      }
    });

    return () => {
      unsubscribe();
      appState.remove();
      toIdle();
    };
  }, [source]);

  const arm = useCallback(() => dispatchRef.current({ type: 'ARM' }), []);
  const next = useCallback(() => dispatchRef.current({ type: 'CONTINUE' }), []);

  return { state, rod, ui, arm, next };
}
