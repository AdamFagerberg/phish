import { StyleSheet, Text, View } from 'react-native';

import { UI } from './theme';

/** The one contextual instruction on the game screen, e.g. "Swing to cast". */
export function HintLine({ text }: { text: string }) {
  return (
    <View style={styles.pill}>
      <Text style={styles.text}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: 'center',
    backgroundColor: UI.panel,
    borderColor: UI.ink,
    borderWidth: 3,
    borderRadius: 999,
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  text: { color: UI.ink, fontSize: 20, fontWeight: '800' },
});
