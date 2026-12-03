import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';

import { UI } from './theme';

type Props = { name: string; weightKg: number; isRecord: boolean };

/** Card for a landed fish. Slides up from below when it mounts. */
export function CatchCard({ name, weightKg, isRecord }: Props) {
  const slide = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const spring = Animated.spring(slide, { toValue: 1, friction: 7, useNativeDriver: true });
    spring.start();
    return () => spring.stop();
  }, [slide]);

  return (
    <Animated.View
      style={[
        styles.card,
        { opacity: slide, transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [240, 0] }) }] },
      ]}
    >
      {isRecord && (
        <View style={styles.record}>
          <Text style={styles.recordText}>NEW RECORD</Text>
        </View>
      )}
      <Text style={styles.name}>{name}</Text>
      <Text style={styles.weight}>{weightKg.toFixed(1)} kg</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    alignSelf: 'center',
    alignItems: 'center',
    minWidth: '72%',
    backgroundColor: UI.panel,
    borderColor: UI.ink,
    borderWidth: 3,
    borderRadius: 20,
    paddingHorizontal: 24,
    paddingVertical: 18,
  },
  record: {
    backgroundColor: UI.accent,
    borderColor: UI.ink,
    borderWidth: 3,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 4,
    marginTop: -34,
    marginBottom: 8,
    transform: [{ rotate: '-4deg' }],
  },
  recordText: { color: UI.panel, fontSize: 14, fontWeight: '900', letterSpacing: 1 },
  name: { color: UI.ink, fontSize: 26, fontWeight: '900' },
  weight: { color: UI.ink, fontSize: 40, fontWeight: '900' },
});
