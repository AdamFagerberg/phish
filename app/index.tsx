import { Link } from 'expo-router';
import { Text, View } from 'react-native';

// Placeholder. The game screen is built in Phase 2.
export default function GameScreen() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 }}>
      <Text style={{ fontSize: 32 }}>Phish</Text>
      <Link href="/debug">Debug</Link>
    </View>
  );
}
