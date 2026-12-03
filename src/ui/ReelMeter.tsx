import { StyleSheet, View } from 'react-native';

import { UI } from './theme';

/** Reel progress, 0–1. The fill turns red while the fish is on a run. */
export function ReelMeter({ progress, running = false }: { progress: number; running?: boolean }) {
  const percent = Math.min(Math.max(progress, 0), 1) * 100;
  return (
    <View style={styles.track}>
      <View style={[styles.fill, { width: `${percent}%`, backgroundColor: running ? UI.accent : UI.water }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    alignSelf: 'center',
    width: '70%',
    height: 22,
    backgroundColor: UI.panel,
    borderColor: UI.ink,
    borderWidth: 3,
    borderRadius: 11,
    overflow: 'hidden',
  },
  fill: { height: '100%' },
});
