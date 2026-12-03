import { Stack, router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import { SPECIES } from '@/game/species';
import type { FishModel, Tier } from '@/game/types';
import { bestBySpecies, useCatches } from '@/store';

const INK = '#1B2F4B';
const PANEL = '#FFF6DC';

// One original silhouette per model size, facing left, in a 100×60 box.
const SHAPES: Record<FishModel, { paths: string[]; eye: [x: number, y: number, r: number] }> = {
  // Slim darter with a forked tail.
  small: {
    paths: [
      'M6 30 C22 16 52 18 70 28 L70 32 C52 42 22 44 6 30 Z',
      'M66 30 L92 14 L84 30 L92 46 Z',
      'M34 21 L46 12 L50 22 Z',
    ],
    eye: [18, 28, 3],
  },
  // Deep oval body, rounded dorsal fin, fan tail.
  medium: {
    paths: [
      'M8 30 C8 14 34 8 52 12 C64 15 72 22 76 30 C72 38 64 45 52 48 C34 52 8 46 8 30 Z',
      'M70 30 L94 10 Q88 30 94 50 Z',
      'M30 14 Q44 0 58 15 Z',
      'M36 47 L44 58 L50 47 Z',
    ],
    eye: [22, 26, 4],
  },
  // Bulky body, spiked dorsal fin, crescent tail.
  large: {
    paths: [
      'M4 32 C4 10 30 4 50 8 C66 11 76 22 80 30 C76 40 66 52 50 55 C30 58 4 54 4 32 Z',
      'M74 30 Q86 22 96 6 Q90 30 96 54 Q86 38 74 30 Z',
      'M24 10 L30 1 L36 8 L44 1 L48 8 L56 3 L58 11 Z',
    ],
    eye: [20, 24, 5],
  },
};

const TIER_COLOR: Record<Tier, string> = {
  common: '#2F8F3A',
  uncommon: '#0B5FB0',
  rare: '#8A63D2',
  legendary: '#D98A00',
};

function FishSilhouette({ model, tint }: { model: FishModel; tint: string | null }) {
  const { paths, eye } = SHAPES[model];
  return (
    <Svg viewBox="0 0 100 60" style={styles.fish}>
      {paths.map((d) => (
        <Path key={d} d={d} fill={tint ?? INK} stroke={INK} strokeWidth={2} strokeLinejoin="round" />
      ))}
      {tint && (
        <>
          <Circle cx={eye[0]} cy={eye[1]} r={eye[2]} fill="#FFFFFF" stroke={INK} strokeWidth={1.5} />
          <Circle cx={eye[0] - eye[2] / 3} cy={eye[1]} r={eye[2] / 2} fill={INK} />
        </>
      )}
    </Svg>
  );
}

export default function LogScreen() {
  const insets = useSafeAreaInsets();
  const records = useCatches((s) => s.records);
  const best = bestBySpecies(records);

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <Stack.Screen options={{ headerShown: false }} />

      <View style={styles.header}>
        <Pressable
          style={styles.back}
          accessibilityRole="button"
          accessibilityLabel="Back to the game"
          hitSlop={8}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        >
          <Svg viewBox="0 0 24 24" width={24} height={24}>
            <Path d="M15 4 L7 12 L15 20" fill="none" stroke={INK} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
        </Pressable>
        <Text style={styles.title}>Catch log</Text>
        <View style={styles.total}>
          <Text style={styles.totalNumber}>{records.length}</Text>
          <Text style={styles.totalLabel}>{records.length === 1 ? 'catch' : 'catches'}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={[styles.grid, { paddingBottom: insets.bottom + 16 }]}>
        {SPECIES.map((sp) => {
          const record = best[sp.id];
          const caught = record !== undefined;
          return (
            <View key={sp.id} style={[styles.cell, !caught && styles.cellLocked]}>
              <FishSilhouette model={sp.model} tint={caught ? sp.tint : null} />
              <Text style={styles.name} numberOfLines={1} adjustsFontSizeToFit>
                {caught ? sp.name : '???'}
              </Text>
              {caught && (
                <>
                  <Text style={[styles.tier, { color: TIER_COLOR[sp.tier] }]}>{sp.tier.toUpperCase()}</Text>
                  <Text style={styles.weight}>Record {record.toFixed(2)} kg</Text>
                </>
              )}
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#2E9BF0' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 12, gap: 12 },
  back: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: PANEL,
    borderWidth: 3,
    borderColor: INK,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { flex: 1, fontSize: 28, fontWeight: '900', color: '#FFFFFF' },
  total: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    backgroundColor: PANEL,
    borderWidth: 3,
    borderColor: INK,
    borderRadius: 22,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  totalNumber: { fontSize: 20, fontWeight: '900', color: INK },
  totalLabel: { fontSize: 14, fontWeight: '700', color: INK },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', paddingHorizontal: 16, rowGap: 12 },
  cell: {
    width: '48%',
    minHeight: 172,
    backgroundColor: PANEL,
    borderWidth: 3,
    borderColor: INK,
    borderRadius: 18,
    padding: 10,
    alignItems: 'center',
  },
  cellLocked: { backgroundColor: '#BFE9FF' },
  fish: { width: '100%', aspectRatio: 100 / 60 },
  name: { marginTop: 6, fontSize: 16, fontWeight: '800', color: INK },
  tier: { marginTop: 2, fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  weight: { marginTop: 4, fontSize: 14, fontWeight: '700', color: INK },
});
