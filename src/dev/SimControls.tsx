// Dev only: buttons that play the game without sensors. Loaded only under `__DEV__`.
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { setSimStroke, simCast, type SimStroke } from './simMotion';

export { subscribeSim } from './simMotion';

const CASTS = [0.1, 0.4, 1];

function Button({ label, active, ...press }: { label: string; active?: boolean; onPress?: () => void; onPressIn?: () => void; onPressOut?: () => void }) {
  return (
    <Pressable {...press} style={({ pressed }) => [styles.button, (active || pressed) && styles.active]}>
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

function Hold({ stroke }: { stroke: SimStroke }) {
  return <Button label={`hold: ${stroke}`} onPressIn={() => setSimStroke(stroke)} onPressOut={() => setSimStroke('still')} />;
}

/** `on` swaps the real sensor for the simulated one; the other buttons only matter while it is on. */
export function SimControls({ on, onToggle }: { on: boolean; onToggle: (on: boolean) => void }) {
  return (
    <View style={styles.row}>
      <Button label={on ? 'sim on' : 'sim off'} active={on} onPress={() => onToggle(!on)} />
      {on && (
        <>
          {CASTS.map((power) => (
            <Button key={power} label={`cast ${power * 100}%`} onPress={() => simCast(power)} />
          ))}
          <Hold stroke="slow" />
          <Hold stroke="fast" />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 4 },
  button: { backgroundColor: '#FFF6DCCC', borderRadius: 6, paddingHorizontal: 7, paddingVertical: 6 },
  active: { backgroundColor: '#F03A2E' },
  label: { color: '#1B2F4B', fontSize: 12, fontWeight: '700' },
});
