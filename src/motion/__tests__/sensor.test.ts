import type { DeviceMotionMeasurement } from 'expo-sensors';

import { toMotionSample } from '../sensor';

const G = 9.81;
const DEG = 180 / Math.PI;

// A reading as expo-sensors delivers it. `gravity` is the down vector in device axes.
function reading(
  gravity: { x: number; y: number; z: number },
  rotationRate = { alpha: 0, beta: 0, gamma: 0 },
  acceleration = { x: 0, y: 0, z: 0 },
): DeviceMotionMeasurement {
  return {
    acceleration: { ...acceleration, timestamp: 12.5 },
    accelerationIncludingGravity: {
      x: acceleration.x + gravity.x,
      y: acceleration.y + gravity.y,
      z: acceleration.z + gravity.z,
      timestamp: 12.5,
    },
    rotation: { alpha: 0, beta: 0, gamma: 0, timestamp: 12.5 },
    rotationRate: { ...rotationRate, timestamp: 12.5 },
    interval: 16,
    orientation: 0,
  };
}

const UPRIGHT = { x: 0, y: -G, z: 0 };

test('timestamp is converted to ms', () => {
  expect(toMotionSample(reading(UPRIGHT), 'ios')?.t).toBe(12500);
});

test('rotation rate is rad/s about the device axes on both platforms, forward swing positive', () => {
  // The top of the phone tipping away from the player is a negative turn about device x.
  // iOS sends x as gamma and z as alpha; Android sends x as alpha and z as gamma.
  const ios = toMotionSample(reading(UPRIGHT, { alpha: 3 * DEG, beta: 2 * DEG, gamma: -1 * DEG }), 'ios');
  const android = toMotionSample(reading(UPRIGHT, { alpha: -1 * DEG, beta: 2 * DEG, gamma: 3 * DEG }), 'android');
  for (const s of [ios, android]) {
    expect(s?.rx).toBeCloseTo(1);
    expect(s?.ry).toBeCloseTo(2);
    expect(s?.rz).toBeCloseTo(3);
  }
});

test('acceleration sign is flipped on iOS only', () => {
  const acceleration = { x: 1, y: -2, z: 3 };
  expect(toMotionSample(reading(UPRIGHT, undefined, acceleration), 'android')).toMatchObject({ ax: 1, ay: -2, az: 3 });
  expect(toMotionSample(reading(UPRIGHT, undefined, acceleration), 'ios')).toMatchObject({ ax: -1, ay: 2, az: -3 });
});

test('pitch and roll are 0 when upright and follow the tilt', () => {
  const upright = toMotionSample(reading(UPRIGHT, undefined, { x: 1, y: -2, z: 3 }), 'ios');
  expect(upright?.pitch).toBeCloseTo(0);
  expect(upright?.roll).toBeCloseTo(0);

  // Flat on a table, face up: the top points away from the player.
  expect(toMotionSample(reading({ x: 0, y: 0, z: -G }), 'ios')?.pitch).toBeCloseTo(Math.PI / 2);
  // Top tipped 30° toward the player.
  const back = toMotionSample(reading({ x: 0, y: -G * Math.cos(Math.PI / 6), z: G * Math.sin(Math.PI / 6) }), 'android');
  expect(back?.pitch).toBeCloseTo(-Math.PI / 6);
  // Top tipped 30° to the player's right.
  const right = toMotionSample(reading({ x: G * Math.sin(Math.PI / 6), y: -G * Math.cos(Math.PI / 6), z: 0 }), 'android');
  expect(right?.roll).toBeCloseTo(Math.PI / 6);
  expect(right?.pitch).toBeCloseTo(0);
});

test('readings with missing sensors are skipped', () => {
  expect(toMotionSample({ ...reading(UPRIGHT), acceleration: null }, 'android')).toBeNull();
  expect(toMotionSample({ ...reading(UPRIGHT), rotationRate: null }, 'android')).toBeNull();
  // Android leaves this out until both the accelerometer and the gravity sensor have reported.
  const partial = { ...reading(UPRIGHT), accelerationIncludingGravity: undefined } as unknown as DeviceMotionMeasurement;
  expect(toMotionSample(partial, 'android')).toBeNull();
});
