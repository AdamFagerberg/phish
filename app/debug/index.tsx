import { Link } from 'expo-router';
import { View } from 'react-native';

export default function DebugIndex() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 }}>
      <Link href="/debug/motion">Motion</Link>
      <Link href="/debug/haptics">Haptics</Link>
      <Link href="/debug/scene">Scene</Link>
    </View>
  );
}
