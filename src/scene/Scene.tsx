import { Canvas, useFrame } from '@react-three/fiber/native';
import { useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import * as THREE from 'three';

import { SPECIES } from '@/game/species';
import type { FishModel, Phase, SceneProps } from '@/game/types';

import { LIGHT_INTENSITY, LIGHT_POSITION } from './materials/toon';
import { TIME, waveHeight } from './materials/water';
import { Bobber } from './objects/Bobber';
import { DECK_Y, DOCK_END_Z, Dock } from './objects/Dock';
import { FishShadow, FoamRings, Splash, spawnRing, triggerSplash, updateRings, updateSplash } from './objects/effects';
import { Fish } from './objects/Fish';
import { Island } from './objects/Island';
import { Line, updateLine } from './objects/Line';
import { Rod, type RodHandle } from './objects/Rod';
import { Sea } from './objects/Sea';
import { DECAL_Y } from './objects/shapes';
import { Sky } from './objects/Sky';

const EYE = new THREE.Vector3(0, DECK_Y + 1.5, -0.3);
const EYE_PITCH = -0.14;
/** Where the caught fish hangs: high and right of centre, against open sky rather than the island. */
const HOLD = new THREE.Vector3(0.08, 0.48, -1.7).applyEuler(new THREE.Euler(EYE_PITCH, 0, 0)).add(EYE);

const CAST_SECONDS = 0.9;
const LEAP_SECONDS = 0.7;
/** Closest the fish is dragged to the dock at full reel progress. */
const NEAR_Z = DOCK_END_Z - 1.5;
const FISH_LENGTH: Record<FishModel, number> = { small: 0.42, medium: 0.5, large: 0.56 };

const SYNC_GL = __DEV__ && Platform.OS === 'ios';

/** Debug only: `onFps` reports the render loop's frames per second, once a second. */
type Props = SceneProps & { onFps?: (fps: number) => void };

/** World z of the bobber for a `bobberDistance` of 0–1. */
const bobberZ = (distance: number) => DOCK_END_Z - 2.5 - distance * 16;
/** Frame-rate independent smoothing factor. */
const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

function World({ state, rod, onFps }: Props) {
  const rig = useRef<THREE.Group>(null);
  const rodRef = useRef<RodHandle>(null);
  const bobberRef = useRef<THREE.Group>(null);
  const lineRef = useRef<THREE.Mesh>(null);
  const ringsRef = useRef<THREE.Group>(null);
  const splashRef = useRef<THREE.Group>(null);
  const shadowRef = useRef<THREE.Group>(null);
  const fishRef = useRef<THREE.Group>(null);

  // The only React state: which species to build the fish for. It changes once per bite.
  const [speciesId, setSpeciesId] = useState('');
  const species = SPECIES.find((s) => s.id === speciesId);

  // Everything the animation remembers between frames.
  const anim = useMemo(
    () => ({
      phase: 'idle' as Phase,
      time: 0, // seconds in the current phase
      landed: true, // bobber has hit the water after the cast
      bend: 0,
      bendSpeed: 0,
      kick: 0, // camera pitch impulse on cast release
      pull: 0, // camera lean toward the water while reeling
      lastDistance: 0,
      ringTimer: 0,
      frames: 0,
      frameTime: 0,
      speciesId: '',
      fishLength: 0.5,
      bobber: new THREE.Vector3(0, DECK_Y + 1, -2),
      from: new THREE.Vector3(), // start of the cast arc / of the fish's leap
      tip: new THREE.Vector3(),
      end: new THREE.Vector3(), // far end of the line
    }),
    [],
  );

  useFrame(({ camera, gl }, delta) => {
    const a = anim;
    // expo-gl queues GL commands without back-pressure, so on the iOS simulator (software
    // rendering, a few fps) the JS loop outruns the GL thread and the view stays blank.
    // A synchronous GL call makes the loop wait for it. Never in release builds or on Android.
    if (SYNC_GL) gl.getContext().getError();

    if (onFps) {
      a.frames += 1;
      a.frameTime += delta;
      if (a.frameTime >= 1) {
        onFps(Math.round(a.frames / a.frameTime));
        a.frames = 0;
        a.frameTime = 0;
      }
    }

    const dt = Math.min(delta, 0.1);
    TIME.value += dt;
    const time = TIME.value;
    const s = state.current;
    const b = a.bobber;
    const size = s.fish ? s.fish.sizeFactor : 0;
    const targetZ = bobberZ(s.bobberDistance);
    const rings = ringsRef.current!;
    const splash = splashRef.current!;
    const fish = fishRef.current!;

    if (s.fish && s.fish.speciesId !== a.speciesId) {
      a.speciesId = s.fish.speciesId;
      const next = SPECIES.find((sp) => sp.id === a.speciesId);
      if (next) a.fishLength = FISH_LENGTH[next.model];
      setSpeciesId(a.speciesId);
    }

    // ── Phase changes ──
    if (s.phase !== a.phase) {
      const splashSize = 1.6 + 1.6 * size;
      if (s.phase === 'luring') {
        a.from.copy(b);
        a.landed = false;
        a.kick = 0.09;
      } else if (s.phase !== 'idle' && s.phase !== 'casting') {
        // Reeling, caught or escaped without a cast before it: the bobber is out there anyway.
        if (a.phase === 'idle' || a.phase === 'casting') b.set(0, 0, targetZ);
        if (s.phase === 'escaped') spawnRing(rings, b.x, b.z, 1.6);
        else triggerSplash(splash, b.x, b.z, splashSize);
        if (s.phase === 'caught') a.from.set(b.x, 0, b.z);
      }
      a.phase = s.phase;
      a.time = 0;
      a.ringTimer = 0;
    }
    a.time += dt;
    a.ringTimer -= dt;
    const reeling = s.phase === 'reeling';

    // ── Camera ──
    a.kick *= Math.exp(-5 * dt);
    a.pull += ((reeling ? 0.03 + 0.07 * size : 0) - a.pull) * ease(6, dt);
    const shake = reeling ? (s.running ? 0.012 + 0.03 * size : 0.002 + 0.006 * size) : 0;
    const r = rig.current!;
    r.position.set(
      EYE.x + Math.sin(time * 47) * shake,
      EYE.y + Math.sin(time * 53 + 1) * shake - a.pull * 0.6,
      EYE.z - a.pull * 1.2,
    );
    r.rotation.set(EYE_PITCH + a.kick - a.pull, 0, Math.sin(time * 31) * shake * 1.5);
    camera.position.copy(r.position);
    camera.quaternion.copy(r.quaternion);

    // ── Rod: follows the phone; the bend is a spring, so it whips back when the load goes ──
    let bendTarget = 0;
    if (reeling) bendTarget = 0.2 + 0.35 * size + (s.running ? 0.1 : 0) + Math.sin(time * 37) * 0.03 * (1 + 2 * size);
    else if (s.phase === 'caught') bendTarget = 0.2;
    a.bendSpeed += ((bendTarget - a.bend) * 140 - a.bendSpeed * 9) * dt;
    a.bend += a.bendSpeed * dt;
    rodRef.current!.pose(rod.current.pitch, rod.current.roll, a.bend);
    rodRef.current!.tip(a.tip);

    // ── Bobber, fish and the far end of the line ──
    let sag = 0.1;
    let jitter = 0;
    let floating = false;
    let shadowed = false;
    const shadow = shadowRef.current!;

    if (s.phase === 'idle' || s.phase === 'casting') {
      // Dangles from the rod tip.
      a.end.copy(a.tip);
      a.end.y -= 0.55;
      b.lerp(a.end, ease(10, dt));
    } else if (s.phase === 'luring' && a.time < CAST_SECONDS) {
      // Cast: an arc from wherever the bobber was out to its spot on the water.
      const k = a.time / CAST_SECONDS;
      b.set(a.from.x * (1 - k), a.from.y * (1 - k) + (1.2 + 2 * s.bobberDistance) * 4 * k * (1 - k), a.from.z + (targetZ - a.from.z) * k);
    } else if (s.phase === 'luring') {
      if (!a.landed) {
        a.landed = true;
        b.set(0, 0, targetZ);
        triggerSplash(splash, 0, targetZ, 1.6);
        spawnRing(rings, 0, targetZ, 1.4);
      } else if (a.lastDistance - s.bobberDistance > 0.003 && a.ringTimer <= 0) {
        // The bobber was pulled in: a lure stroke.
        spawnRing(rings, b.x, b.z, 0.9);
        a.ringTimer = 0.3;
      }
      b.z += (targetZ - b.z) * ease(4, dt);
      b.y = waveHeight(0, b.z, time) + 0.06 + Math.sin(time * 3.1) * 0.025;
      sag = 0.25;
      floating = true;
      // The fish circles the bobber, closing in.
      shadowed = true;
      const radius = 0.9 + 3.6 * Math.exp(-(a.time - CAST_SECONDS) / 5);
      const angle = time * 0.8;
      shadow.position.set(b.x + Math.cos(angle) * radius, DECAL_Y - 0.03, b.z + Math.sin(angle) * radius);
      shadow.rotation.y = -angle - Math.PI / 2;
    } else if (reeling) {
      // The fish drags the bobber under and thrashes from side to side, closer as the reel fills.
      const reach = (0.25 + 0.8 * size) * (s.running ? 1.7 : 1);
      a.end.set(
        Math.sin(time * 2.3) * reach + Math.sin(time * 5.9) * reach * 0.35,
        -0.4,
        targetZ + (NEAR_Z - targetZ) * s.reelProgress * 0.85,
      );
      b.lerp(a.end, ease(8, dt));
      sag = 0;
      jitter = 0.008 + 0.025 * size;
      if (a.ringTimer <= 0) {
        spawnRing(rings, b.x, b.z, 0.7 + 0.8 * size);
        a.ringTimer = s.running ? 0.22 : 0.55;
      }
      shadowed = true;
      shadow.position.set(b.x, DECAL_Y - 0.03, b.z);
      shadow.rotation.y = Math.PI / 2 + Math.sin(time * (s.running ? 17 : 9)) * 0.5;
    } else if (s.phase === 'caught') {
      // The fish leaps out toward the camera and hangs there.
      const k = Math.min(a.time / LEAP_SECONDS, 1);
      const e = 1 - (1 - k) * (1 - k) * (1 - k);
      fish.position.lerpVectors(a.from, HOLD, e);
      fish.position.y += Math.sin(k * Math.PI) * 0.9 + Math.sin(time * 2) * 0.025 * e;
      fish.rotation.set(0, Math.PI + 0.45, 0.2 + (1 - e) * 1.2 + Math.sin(time * 1.7) * 0.05);
      const length = a.fishLength * (0.85 + 0.3 * size);
      fish.scale.setScalar(length * (0.3 + 0.7 * e));
      a.end.copy(fish.position);
      a.end.x -= length * 0.4;
      sag = 0.05;
    } else {
      // Escaped: the bobber is left floating and the line lies slack.
      b.y = waveHeight(b.x, b.z, time) + 0.06;
      sag = 1.1;
      floating = true;
    }
    a.lastDistance = s.bobberDistance;

    const bobber = bobberRef.current!;
    bobber.position.copy(b);
    // Stylised cheat: the float grows with distance so it stays readable far out and is not
    // a beach ball when it dangles in front of the camera.
    bobber.scale.setScalar(Math.min(Math.max(b.distanceTo(camera.position) * 0.085, 0.33), 1.5));
    bobber.visible = s.phase !== 'caught';
    // The line ends at the water while the fish holds the bobber under, else at the bobber's tip.
    if (reeling) a.end.set(b.x, 0, b.z);
    else if (s.phase !== 'caught') a.end.set(b.x, b.y + 0.36 * bobber.scale.y, b.z);
    bobber.children[0].visible = floating; // foam edge
    fish.visible = s.phase === 'caught';
    shadow.visible = shadowed;
    shadow.scale.setScalar(1.1 + 1.7 * size);
    updateLine(lineRef.current!, a.tip, a.end, sag, jitter, time, camera.position);
    updateRings(rings, dt);
    updateSplash(splash, dt);
  });

  return (
    <>
      <directionalLight position={LIGHT_POSITION} intensity={LIGHT_INTENSITY} />
      <Sky />
      <Sea />
      <Island />
      <Dock />
      <group ref={rig}>
        <Rod ref={rodRef} position={[0.3, -0.52, -0.5]} />
      </group>
      <Bobber ref={bobberRef} />
      <Line ref={lineRef} />
      <FoamRings ref={ringsRef} />
      <Splash ref={splashRef} />
      <FishShadow ref={shadowRef} />
      <group ref={fishRef}>{species && <Fish model={species.model} tint={species.tint} />}</group>
    </>
  );
}

export function Scene(props: Props) {
  return (
    <Canvas flat camera={{ fov: 68, near: 0.1, far: 1000 }}>
      <World {...props} />
    </Canvas>
  );
}
