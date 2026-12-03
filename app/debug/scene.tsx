import { Stack } from 'expo-router';
import { useReducer, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { initialState } from '@/game';
import { SPECIES } from '@/game/species';
import type { GameState, Phase, RodPose } from '@/game/types';
import { Scene } from '@/scene/Scene';
import { CatchCard } from '@/ui/CatchCard';
import { HintLine } from '@/ui/HintLine';
import { ReelMeter } from '@/ui/ReelMeter';

// Scene debug screen: the Scene full-screen, driven by mutating the refs it reads.

const PHASES: Phase[] = ['idle', 'casting', 'luring', 'reeling', 'caught', 'escaped'];
const HINTS: Record<Phase, string> = {
  idle: 'Tap when ready',
  casting: 'Swing to cast',
  luring: 'Sway slowly…',
  reeling: 'Reel! Reel!',
  caught: 'Got one!',
  escaped: 'It got away',
};
const clamp = (value: number, min: number, max: number) => Math.round(Math.min(Math.max(value, min), max) * 100) / 100;

function Button({ label, active, onPress }: { label: string; active?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.button, active && styles.active]}>
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

function Stepper({ label, value, onStep }: { label: string; value: string; onStep: (direction: number) => void }) {
  return (
    <View style={styles.stepper}>
      <Button label={`${label} −`} onPress={() => onStep(-1)} />
      <Text style={styles.value}>{value}</Text>
      <Button label={`${label} +`} onPress={() => onStep(1)} />
    </View>
  );
}

export default function SceneDebug() {
  const state = useRef<GameState>({
    ...initialState,
    castPower: 0.5,
    bobberDistance: 0.5,
    reelProgress: 0.5,
    fish: { speciesId: SPECIES[3].id, weightKg: 2, sizeFactor: 0.5 },
  });
  const rod = useRef<RodPose>({ pitch: 0, roll: 0 });
  // The refs are the source of truth; this only re-renders the overlay after a change.
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  const [controls, setControls] = useState(true);
  const [ui, setUi] = useState(false);
  const [fps, setFps] = useState(0);

  const s = state.current;
  const fish = s.fish!;
  const speciesIndex = SPECIES.findIndex((sp) => sp.id === fish.speciesId);
  const species = SPECIES[speciesIndex];
  const set = (change: () => void) => () => {
    change();
    refresh();
  };

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <Scene state={state} rod={rod} onFps={setFps} />

      {ui && (
        <View style={styles.ui} pointerEvents="none">
          <HintLine text={HINTS[s.phase]} />
          {s.phase === 'reeling' && <ReelMeter progress={s.reelProgress} running={s.running} />}
          <View style={styles.spacer} />
          {s.phase === 'caught' && <CatchCard name={species.name} weightKg={fish.weightKg} isRecord={fish.sizeFactor > 0.5} />}
        </View>
      )}

      <View style={styles.overlay}>
        <View style={styles.row}>
          <Button label={controls ? 'hide' : 'debug'} onPress={() => setControls(!controls)} />
          <Button label="ui" active={ui} onPress={() => setUi(!ui)} />
          {controls && <Button label="running" active={s.running} onPress={set(() => (s.running = !s.running))} />}
          <Text style={styles.value}>{fps} fps</Text>
        </View>
        {controls && (
          <>
            <View style={styles.row}>
              {PHASES.map((phase) => (
                <Button key={phase} label={phase} active={s.phase === phase} onPress={set(() => (s.phase = phase))} />
              ))}
            </View>
            <View style={styles.row}>
              <Stepper label="dist" value={s.bobberDistance.toFixed(1)} onStep={(d) => set(() => (s.bobberDistance = clamp(s.bobberDistance + d * 0.1, 0, 1)))()} />
              <Stepper label="reel" value={s.reelProgress.toFixed(1)} onStep={(d) => set(() => (s.reelProgress = clamp(s.reelProgress + d * 0.1, 0, 1)))()} />
            </View>
            <View style={styles.row}>
              <Stepper label="size" value={fish.sizeFactor.toFixed(2)} onStep={(d) => set(() => (fish.sizeFactor = clamp(fish.sizeFactor + d * 0.25, 0, 1)))()} />
              <Stepper
                label="fish"
                value={species.model}
                onStep={(d) => set(() => (fish.speciesId = SPECIES[(speciesIndex + d + SPECIES.length) % SPECIES.length].id))()}
              />
            </View>
            <View style={styles.row}>
              <Stepper label="pitch" value={rod.current.pitch.toFixed(1)} onStep={(d) => set(() => (rod.current.pitch = clamp(rod.current.pitch + d * 0.2, -1.6, 1.6)))()} />
              <Stepper label="roll" value={rod.current.roll.toFixed(1)} onStep={(d) => set(() => (rod.current.roll = clamp(rod.current.roll + d * 0.2, -1.6, 1.6)))()} />
            </View>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  ui: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, paddingTop: 70, paddingBottom: 190, gap: 12 },
  spacer: { flex: 1 },
  overlay: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 6, paddingBottom: 24, gap: 4, backgroundColor: '#1B2F4B99' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  button: { backgroundColor: '#FFF6DC', borderRadius: 6, paddingHorizontal: 7, paddingVertical: 5 },
  active: { backgroundColor: '#F03A2E' },
  label: { color: '#1B2F4B', fontSize: 12, fontWeight: '700' },
  value: { color: '#FFFFFF', fontSize: 12, minWidth: 40, textAlign: 'center' },
});
