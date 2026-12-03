import AsyncStorage from '@react-native-async-storage/async-storage';
import { useKeepAwake } from 'expo-keep-awake';
import { Link, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { SPECIES } from '@/game/species';
import type { Phase } from '@/game/types';
import { useGame } from '@/game/useGame';
import { requestMotionPermission } from '@/motion';
import { Scene } from '@/scene/Scene';
import { CatchCard } from '@/ui/CatchCard';
import { HintLine } from '@/ui/HintLine';
import { ReelMeter } from '@/ui/ReelMeter';
import { UI } from '@/ui/theme';

// Dev only: play without sensors. The require is dropped from release bundles.
const Sim = __DEV__ ? (require('@/dev/SimControls') as typeof import('@/dev/SimControls')) : null;

const INTRO_SEEN_KEY = 'phish-intro-seen';

const HINTS: Record<Phase, string> = {
  idle: 'Tap Ready to fish',
  casting: 'Swing to cast',
  luring: 'Sway slowly…',
  reeling: 'Reel! Reel!',
  caught: 'Got one!',
  escaped: 'It got away',
};

export default function GameScreen() {
  useKeepAwake();
  const insets = useSafeAreaInsets();
  const [sim, setSim] = useState(false);
  const { state, rod, ui, arm, next } = useGame(Sim && sim ? Sim.subscribeSim : undefined);

  const [intro, setIntro] = useState<'loading' | 'show' | 'done'>('loading');
  useEffect(() => {
    AsyncStorage.getItem(INTRO_SEEN_KEY)
      .catch(() => null)
      .then((seen) => setIntro(seen ? 'done' : 'show'));
  }, []);
  const closeIntro = () => {
    setIntro('done');
    AsyncStorage.setItem(INTRO_SEEN_KEY, '1');
    // Shows the iOS motion prompt. The game goes on whatever the answer is.
    requestMotionPermission();
  };

  const { phase } = ui;
  const over = phase === 'caught' || phase === 'escaped';
  const species = ui.fish && SPECIES.find((s) => s.id === ui.fish!.speciesId);

  return (
    <View style={styles.screen}>
      <Scene state={state} rod={rod} />

      {over && <Pressable style={StyleSheet.absoluteFill} onPress={next} accessibilityRole="button" accessibilityLabel="Continue" />}

      <View style={[styles.ui, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.top}>
          {(phase === 'idle' || over) && (
            <Pressable
              style={styles.round}
              accessibilityRole="button"
              accessibilityLabel="Catch log"
              hitSlop={8}
              onPress={() => router.push('/log')}
            >
              <Svg viewBox="0 0 24 24" width={24} height={24}>
                <Path d="M5 6 H19 M5 12 H19 M5 18 H19" fill="none" stroke={UI.ink} strokeWidth={3.5} strokeLinecap="round" />
              </Svg>
            </Pressable>
          )}
          {__DEV__ && (
            <Link href="/debug" style={styles.debug}>
              debug
            </Link>
          )}
        </View>

        {intro === 'done' && (
          <View style={styles.passive}>
            <HintLine text={HINTS[phase]} />
            {phase === 'reeling' && <ReelMeter progress={ui.reelProgress} running={ui.running} />}
          </View>
        )}

        <View style={styles.spacer} />

        {over && (
          <View style={styles.passive}>
            {phase === 'caught' && species && ui.fish && (
              <CatchCard name={species.name} weightKg={ui.fish.weightKg} isRecord={ui.isRecord} />
            )}
            <Text style={styles.continue}>Tap to continue</Text>
          </View>
        )}
        {phase === 'idle' && intro === 'done' && (
          <Pressable style={styles.ready} accessibilityRole="button" onPress={arm}>
            <Text style={styles.readyText}>Ready</Text>
          </Pressable>
        )}
        {Sim && <Sim.SimControls on={sim} onToggle={setSim} />}
      </View>

      {intro === 'show' && (
        <View style={[styles.intro, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}>
          <View style={styles.panel}>
            <Text style={styles.title}>Phish</Text>
            <Text style={styles.body}>
              You fish by moving your phone. Swing it to cast, sway it slowly to tempt a fish, then shake it fast to reel
              in.
            </Text>
            <Text style={styles.body}>Phish needs motion access to feel your moves.</Text>
            <Text style={styles.warning}>Hold on tight, and mind your surroundings.</Text>
            <Pressable style={styles.ready} accessibilityRole="button" onPress={closeIntro}>
              <Text style={styles.readyText}>Let's fish</Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#2E9BF0' },
  // Overlay containers let touches through to what is behind them; only the buttons take them.
  ui: { ...StyleSheet.absoluteFill, paddingHorizontal: 16, gap: 12, pointerEvents: 'box-none' },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, pointerEvents: 'box-none' },
  passive: { gap: 12, pointerEvents: 'none' },
  spacer: { flex: 1, pointerEvents: 'none' },
  debug: { color: '#FFFFFF', fontSize: 12, opacity: 0.7, padding: 8 },
  round: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: UI.panel,
    borderWidth: 3,
    borderColor: UI.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  continue: { alignSelf: 'center', color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  ready: {
    alignSelf: 'center',
    backgroundColor: UI.accent,
    borderColor: UI.ink,
    borderWidth: 3,
    borderRadius: 999,
    paddingHorizontal: 48,
    paddingVertical: 14,
  },
  readyText: { color: UI.panel, fontSize: 24, fontWeight: '900' },
  intro: { ...StyleSheet.absoluteFill, justifyContent: 'center', paddingHorizontal: 24, backgroundColor: '#1B2F4B99' },
  panel: {
    backgroundColor: UI.panel,
    borderColor: UI.ink,
    borderWidth: 3,
    borderRadius: 20,
    padding: 24,
    gap: 14,
  },
  title: { color: UI.ink, fontSize: 36, fontWeight: '900', textAlign: 'center' },
  body: { color: UI.ink, fontSize: 17, lineHeight: 24 },
  warning: { color: UI.accent, fontSize: 17, lineHeight: 24, fontWeight: '800' },
});
