import { useEffect, useState } from 'react';
import { Button, Text, View } from 'react-native';

import * as haptics from '@/haptics';

export default function HapticsDebug() {
  const [step, setStep] = useState(5); // sizeFactor in tenths
  const size = step / 10;

  useEffect(() => haptics.stop, []);

  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <Button title="−" onPress={() => setStep((s) => Math.max(0, s - 1))} />
        <Text style={{ fontSize: 20 }}>sizeFactor {size.toFixed(1)}</Text>
        <Button title="+" onPress={() => setStep((s) => Math.min(10, s + 1))} />
      </View>
      <Button title="tick()" onPress={haptics.tick} />
      <Button title="bite(size)" onPress={() => haptics.bite(size)} />
      <Button title="startFight(size)" onPress={() => haptics.startFight(size)} />
      <Button title="setRun(true)" onPress={() => haptics.setRun(true)} />
      <Button title="setRun(false)" onPress={() => haptics.setRun(false)} />
      <Button title="stop()" onPress={haptics.stop} />
      <Button title="success()" onPress={haptics.success} />
      <Button title="fail()" onPress={haptics.fail} />
    </View>
  );
}
