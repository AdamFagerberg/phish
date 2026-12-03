import { DeviceMotion, type DeviceMotionMeasurement } from 'expo-sensors';
import { Platform } from 'react-native';

import type { MotionSample } from '../game/types';
import { SAMPLE_INTERVAL_MS } from './tuning';

const DEG_TO_RAD = Math.PI / 180;

// Converts an expo-sensors reading to a MotionSample. Device axes on both platforms, in
// portrait: x to the right, y to the top of the phone, z out of the screen.
// Platform facts below are read from the expo-sensors 58 native sources, not from a device.
// Returns null until every sensor has reported (Android omits fields at first).
export function toMotionSample(m: DeviceMotionMeasurement, os: string): MotionSample | null {
  const a = m.acceleration;
  const r = m.rotationRate;
  const g = m.accelerationIncludingGravity;
  if (!a || !r || !g) return null;

  // rotationRate is deg/s on both platforms, but the keys map to different axes:
  // iOS sends alpha = z, beta = y, gamma = x; Android sends alpha = x, beta = y, gamma = z.
  const ios = os === 'ios';
  const gyroX = (ios ? r.gamma : r.alpha) * DEG_TO_RAD;
  const gyroZ = (ios ? r.alpha : r.gamma) * DEG_TO_RAD;

  // acceleration is m/s² on both. Core Motion's sign is opposite to Android's (which is
  // the true acceleration of the device), so iOS is negated.
  const sign = ios ? -1 : 1;

  // Gravity in device axes, pointing down on both platforms. Pitch and roll come from this
  // rather than from `rotation`, whose Euler angles are singular when the phone is upright.
  const gx = g.x - a.x;
  const gy = g.y - a.y;
  const gz = g.z - a.z;

  return {
    t: a.timestamp * 1000,
    ax: sign * a.x,
    ay: sign * a.y,
    az: sign * a.z,
    // A right-handed turn about x tips the top of the phone toward the player; the contract
    // wants forward (away) positive.
    rx: -gyroX,
    ry: r.beta * DEG_TO_RAD,
    rz: gyroZ,
    // 0 = upright portrait. Positive pitch = top tipped away from the player (flat, face
    // up = +π/2). Positive roll = top tipped to the player's right.
    pitch: Math.atan2(-gz, -gy),
    roll: Math.asin(Math.max(-1, Math.min(1, gx / (Math.hypot(gx, gy, gz) || 1)))),
  };
}

export function subscribeMotion(onSample: (s: MotionSample) => void): () => void {
  // Android only emits when the time since the last emit is strictly greater than the
  // interval, checked once per display frame, so 16 would drop about every other 60 Hz frame.
  DeviceMotion.setUpdateInterval(Platform.OS === 'android' ? SAMPLE_INTERVAL_MS - 1 : SAMPLE_INTERVAL_MS);
  const subscription = DeviceMotion.addListener((m) => {
    const sample = toMotionSample(m, Platform.OS);
    if (sample) onSample(sample);
  });
  return () => subscription.remove();
}

// Shows the iOS motion prompt. Resolves true when motion data may be used.
// Android needs no permission for these sensors, so it never prompts there.
export async function requestMotionPermission(): Promise<boolean> {
  if (Platform.OS !== 'ios') return true;
  return (await DeviceMotion.requestPermissionsAsync()).granted;
}
