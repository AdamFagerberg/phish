import * as Haptics from 'expo-haptics';
import { Platform, Vibration } from 'react-native';

import * as haptics from '../index';
import {
  androidFightPattern,
  biteDurationMs,
  biteHasBuzz,
  bitePulseIntervalMs,
  fightDelayMs,
  fightIntervalMs,
  fightJitter,
  impactStyle,
} from '../patterns';

jest.mock('expo-haptics', () => ({
  ...jest.requireActual('expo-haptics'),
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
}));

const impact = Haptics.impactAsync as jest.Mock;
const notification = Haptics.notificationAsync as jest.Mock;
const sizes = Array.from({ length: 11 }, (_, i) => i / 10);
const mid = () => 0.5; // rng that removes jitter
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

function expectMonotonic(values: number[], direction: 'up' | 'down') {
  for (let i = 1; i < values.length; i++) {
    if (direction === 'up') expect(values[i]).toBeGreaterThanOrEqual(values[i - 1]);
    else expect(values[i]).toBeLessThanOrEqual(values[i - 1]);
  }
  expect(values[values.length - 1]).not.toBe(values[0]);
}

describe('patterns', () => {
  it('matches the PLAN.md table at the extremes', () => {
    expect(biteDurationMs(0)).toBe(300);
    expect(biteDurationMs(1)).toBe(1500);
    expect(fightIntervalMs(0, false)).toBe(180);
    expect(fightIntervalMs(1, false)).toBe(50);
    expect(impactStyle(0)).toBe(Haptics.ImpactFeedbackStyle.Light);
    expect(impactStyle(0.5)).toBe(Haptics.ImpactFeedbackStyle.Medium);
    expect(impactStyle(1)).toBe(Haptics.ImpactFeedbackStyle.Heavy);
  });

  it('scales monotonically with sizeFactor', () => {
    const rank = [
      Haptics.ImpactFeedbackStyle.Light,
      Haptics.ImpactFeedbackStyle.Medium,
      Haptics.ImpactFeedbackStyle.Heavy,
    ];
    expectMonotonic(sizes.map(biteDurationMs), 'up');
    expectMonotonic(sizes.map(bitePulseIntervalMs), 'down');
    expectMonotonic(sizes.map((s) => Number(biteHasBuzz(s))), 'up');
    expectMonotonic(sizes.map((s) => rank.indexOf(impactStyle(s))), 'up');
    expectMonotonic(sizes.map((s) => fightIntervalMs(s, false)), 'down');
    expectMonotonic(sizes.map((s) => fightJitter(s, false)), 'up');
    // Android: longer pulses, shorter cycle
    expectMonotonic(sizes.map((s) => androidFightPattern(s, false, mid)[1]), 'up');
    expectMonotonic(sizes.map((s) => sum(androidFightPattern(s, false, mid))), 'down');
  });

  it('clamps out-of-range sizeFactor', () => {
    expect(biteDurationMs(-1)).toBe(biteDurationMs(0));
    expect(fightIntervalMs(2, false)).toBe(fightIntervalMs(1, false));
  });

  it('jitters around the interval, more for big fish', () => {
    expect(fightDelayMs(0, false, 0)).toBe(fightDelayMs(0, false, 1)); // small fish: regular
    expect(fightDelayMs(1, false, 0.5)).toBe(fightIntervalMs(1, false));
    expect(fightDelayMs(1, false, 0)).toBeLessThan(fightDelayMs(1, false, 1));
  });

  it('is faster while running, for every size', () => {
    for (const s of sizes) {
      expect(fightIntervalMs(s, true)).toBeLessThan(fightIntervalMs(s, false));
      expect(sum(androidFightPattern(s, true, mid))).toBeLessThan(sum(androidFightPattern(s, false, mid)));
    }
  });

  it('builds a valid Android pattern', () => {
    for (const s of sizes) {
      for (const running of [false, true]) {
        const pattern = androidFightPattern(s, running, Math.random);
        expect(pattern[0]).toBe(0);
        expect(pattern.length % 2).toBe(1); // wait, then on/off pairs
        for (const ms of pattern.slice(1)) {
          expect(Number.isInteger(ms)).toBe(true);
          expect(ms).toBeGreaterThan(0);
        }
      }
    }
  });
});

describe.each(['ios', 'android'] as const)('haptics on %s', (os) => {
  const originalOS = Platform.OS;
  let vibrate: jest.SpyInstance;
  let cancel: jest.SpyInstance;

  beforeEach(() => {
    Platform.OS = os;
    jest.useFakeTimers();
    jest.spyOn(Math, 'random').mockReturnValue(0.5);
    vibrate = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => {});
    vibrate.mockClear(); // RN's Jest setup already mocks Vibration, so call history survives restoreAllMocks
    cancel = jest.spyOn(Vibration, 'cancel').mockImplementation(() => {});
    impact.mockClear();
    notification.mockClear();
  });

  afterEach(() => {
    haptics.stop();
    jest.restoreAllMocks();
    jest.useRealTimers();
    Platform.OS = originalOS;
  });

  // Number of fight pulses in `ms`: impact calls on iOS, on-segments of the looping pattern on Android.
  function pulsesIn(ms: number): number {
    if (os === 'ios') {
      impact.mockClear();
      jest.advanceTimersByTime(ms);
      return impact.mock.calls.length;
    }
    const [pattern, repeat] = vibrate.mock.calls[vibrate.mock.calls.length - 1];
    expect(repeat).toBe(true);
    return (ms / sum(pattern)) * ((pattern.length - 1) / 2);
  }

  it('startFight pulses repeatedly, faster for bigger fish', () => {
    haptics.startFight(0);
    const small = pulsesIn(1800);
    haptics.startFight(1);
    const large = pulsesIn(1800);
    expect(small).toBeCloseTo(10, 0);
    expect(large).toBeGreaterThan(small * 2);
  });

  it('setRun speeds the fight up and back down', () => {
    haptics.startFight(0.5);
    const normal = pulsesIn(2000);
    haptics.setRun(true);
    const running = pulsesIn(2000);
    haptics.setRun(false);
    const after = pulsesIn(2000);
    expect(running).toBeGreaterThan(normal * 1.5);
    expect(Math.abs(after - normal)).toBeLessThanOrEqual(1); // timer phase can shift the count by one
  });

  it('setRun does nothing when no fight is playing', () => {
    haptics.setRun(true);
    expect(vibrate).not.toHaveBeenCalled();
    expect(impact).not.toHaveBeenCalled();
    expect(jest.getTimerCount()).toBe(0);
  });

  it('stop silences everything and leaves no timers', () => {
    haptics.startFight(1);
    haptics.setRun(true);
    haptics.stop();
    expect(jest.getTimerCount()).toBe(0);
    expect(cancel).toHaveBeenCalled();
    impact.mockClear();
    vibrate.mockClear();
    jest.advanceTimersByTime(5000);
    haptics.setRun(false); // must not restart a stopped fight
    expect(impact).not.toHaveBeenCalled();
    expect(vibrate).not.toHaveBeenCalled();

    haptics.bite(1);
    haptics.stop();
    expect(jest.getTimerCount()).toBe(0);
  });

  it('stop is safe when nothing is playing and when repeated', () => {
    expect(() => {
      haptics.stop();
      haptics.stop();
    }).not.toThrow();
    expect(jest.getTimerCount()).toBe(0);
  });

  it('starting twice does not double up', () => {
    haptics.startFight(0.5);
    const once = pulsesIn(2000);
    haptics.startFight(0.5);
    haptics.startFight(0.5);
    expect(Math.abs(pulsesIn(2000) - once)).toBeLessThanOrEqual(1);
    expect(jest.getTimerCount()).toBe(os === 'ios' ? 1 : 0);
  });

  it('bite replaces a fight, and a fight replaces a bite', () => {
    haptics.startFight(0.5);
    haptics.bite(0);
    jest.advanceTimersByTime(5000);
    expect(jest.getTimerCount()).toBe(0); // fight loop gone, bite finished

    haptics.bite(1);
    haptics.startFight(0);
    expect(pulsesIn(1800)).toBeCloseTo(10, 0); // only the fight's pulses
  });

  it('swallows rejected haptic promises', async () => {
    impact.mockImplementation(() => Promise.reject(new Error('no haptic engine')));
    notification.mockImplementation(() => Promise.reject(new Error('no haptic engine')));
    haptics.tick();
    haptics.success();
    haptics.fail();
    haptics.bite(0.2);
    haptics.startFight(0.2);
    haptics.stop();
    await Promise.resolve(); // an unhandled rejection would fail the test run
    impact.mockImplementation(() => Promise.resolve());
    notification.mockImplementation(() => Promise.resolve());
  });

  it('tick, success and fail fire one-shot feedback', () => {
    haptics.tick();
    expect(impact).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Light);
    haptics.success();
    expect(notification).toHaveBeenCalledWith(Haptics.NotificationFeedbackType.Success);
    haptics.fail();
    expect(notification).toHaveBeenCalledWith(Haptics.NotificationFeedbackType.Error);
    expect(jest.getTimerCount()).toBe(0);
  });
});

describe('bite', () => {
  const originalOS = Platform.OS;
  let vibrate: jest.SpyInstance;

  beforeEach(() => {
    jest.useFakeTimers();
    vibrate = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => {});
    vibrate.mockClear(); // RN's Jest setup already mocks Vibration, so call history survives restoreAllMocks
    jest.spyOn(Vibration, 'cancel').mockImplementation(() => {});
    impact.mockClear();
  });

  afterEach(() => {
    haptics.stop();
    jest.restoreAllMocks();
    jest.useRealTimers();
    Platform.OS = originalOS;
  });

  it('iOS: longer, heavier burst for bigger fish, with the system buzz only for large ones', () => {
    Platform.OS = 'ios';
    haptics.bite(0);
    jest.advanceTimersByTime(5000);
    const small = impact.mock.calls.length;
    expect(impact).toHaveBeenLastCalledWith(Haptics.ImpactFeedbackStyle.Light);
    expect(vibrate).not.toHaveBeenCalled();
    expect(jest.getTimerCount()).toBe(0); // burst ends by itself

    impact.mockClear();
    haptics.bite(1);
    jest.advanceTimersByTime(5000);
    expect(impact.mock.calls.length).toBeGreaterThan(small * 3);
    expect(impact).toHaveBeenLastCalledWith(Haptics.ImpactFeedbackStyle.Heavy);
    expect(vibrate).toHaveBeenCalledTimes(1);
    expect(vibrate).toHaveBeenCalledWith();
    expect(jest.getTimerCount()).toBe(0);
  });

  it('Android: one buzz whose length scales with size', () => {
    Platform.OS = 'android';
    haptics.bite(0);
    haptics.bite(1);
    expect(vibrate.mock.calls).toEqual([[300], [1500]]);
    expect(impact).not.toHaveBeenCalled();
    expect(jest.getTimerCount()).toBe(0);
  });
});
