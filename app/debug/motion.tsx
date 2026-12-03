import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';

import type { MotionSample, StrokeReading } from '@/game/types';
import { createCastDetector, createStrokeAnalyser, requestMotionPermission, subscribeMotion } from '@/motion';

type Readout = {
  sample: MotionSample;
  reading: StrokeReading;
  hz: number; // samples per second actually received
  strokes: number;
  casts: number;
  lastCastPower: number | null;
};

const REFRESH_MS = 100;

export default function MotionDebug() {
  const [permission, setPermission] = useState<boolean | null>(null);
  const [view, setView] = useState<Readout | null>(null);

  useEffect(() => {
    const castDetector = createCastDetector();
    const strokeAnalyser = createStrokeAnalyser();
    let latest: Omit<Readout, 'hz'> | null = null;
    let strokes = 0;
    let casts = 0;
    let lastCastPower: number | null = null;
    let samples = 0;

    requestMotionPermission().then(setPermission);
    const unsubscribe = subscribeMotion((sample) => {
      samples++;
      const reading = strokeAnalyser.push(sample);
      if (reading.stroke) strokes++;
      const cast = castDetector.push(sample);
      if (cast) {
        casts++;
        lastCastPower = cast.power;
      }
      latest = { sample, reading, strokes, casts, lastCastPower };
    });
    // Sensors arrive at 60 Hz; the screen only needs to redraw a few times a second.
    const timer = setInterval(() => {
      if (latest) setView({ ...latest, hz: (samples * 1000) / REFRESH_MS });
      samples = 0;
    }, REFRESH_MS);

    return () => {
      unsubscribe();
      clearInterval(timer);
    };
  }, []);

  const s = view?.sample;
  const r = view?.reading;
  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.line}>
        permission: {permission === null ? '…' : permission ? 'granted' : 'denied'}
      </Text>
      {!view || !s || !r ? (
        <Text style={styles.line}>No samples yet (simulators have no motion sensors).</Text>
      ) : (
        <>
          <Text style={styles.kind}>{r.kind.toUpperCase()}</Text>
          <Text style={styles.line}>energy {r.energy.toFixed(2)}</Text>
          <Text style={styles.line}>stroke rate {r.strokeRate.toFixed(1)} /s</Text>
          <Text style={styles.line}>strokes {view.strokes}</Text>
          <Text style={styles.line}>
            last cast power {view.lastCastPower === null ? '—' : view.lastCastPower.toFixed(2)} (casts {view.casts})
          </Text>

          <Text style={styles.heading}>Acceleration (m/s²)</Text>
          <Text style={styles.line}>
            ax {fmt(s.ax)} ay {fmt(s.ay)} az {fmt(s.az)}
          </Text>
          <Text style={styles.heading}>Rotation rate (rad/s)</Text>
          <Text style={styles.line}>
            rx {fmt(s.rx)} ry {fmt(s.ry)} rz {fmt(s.rz)}
          </Text>
          <Text style={styles.heading}>Orientation (°)</Text>
          <Text style={styles.line}>
            pitch {fmt((s.pitch * 180) / Math.PI)} roll {fmt((s.roll * 180) / Math.PI)}
          </Text>
          <Text style={styles.heading}>Samples</Text>
          <Text style={styles.line}>{view.hz.toFixed(0)} per second</Text>
        </>
      )}
    </ScrollView>
  );
}

function fmt(n: number) {
  return n.toFixed(2).padStart(7);
}

const styles = StyleSheet.create({
  container: { padding: 24, gap: 6 },
  kind: { fontSize: 40, fontWeight: 'bold' },
  heading: { marginTop: 12, fontWeight: 'bold' },
  line: { fontSize: 16, fontVariant: ['tabular-nums'] },
});
