import { useFrame } from '@react-three/fiber/native';
import { useRef } from 'react';
import * as THREE from 'three';

import type { FishModel } from '@/game/types';

import { MAT, toonTint } from '../materials/toon';
import { TIME } from '../materials/water';
import { smallSphere, sphere } from './shapes';

// Placeholder fish, each about one unit long with the nose toward +X. Every fin is the same
// flattened cone, whose tip points along +Y until a mesh rotates it.
const fin = new THREE.ConeGeometry(1, 1, 5);
const pupil = new THREE.SphereGeometry(1, 5, 3);
const BACK = -Math.PI / 2; // rotation-z that points a fin tip at the nose, so it fans out toward the tail

type Vec = [number, number, number];
type Part = { position: Vec; scale: Vec; turn?: number };
type Shape = {
  body: Vec;
  head?: Part; // extra lump: the large fish's jaw
  eye: { position: Vec; size: number }; // mirrored to both sides
  tailAt: number; // x of the tail pivot
  tail: Part[]; // wiggled together
  fins: Part[];
  wiggle: number; // tail beats per second
};

const SHAPES: Record<FishModel, Shape> = {
  // Slim darter with a forked tail.
  small: {
    body: [0.5, 0.17, 0.13],
    eye: { position: [0.3, 0.05, 0.085], size: 0.075 },
    tailAt: -0.44,
    tail: [
      { position: [-0.12, 0.09, 0], scale: [0.09, 0.3, 0.025], turn: BACK - 0.55 },
      { position: [-0.12, -0.09, 0], scale: [0.09, 0.3, 0.025], turn: BACK + 0.55 },
    ],
    fins: [{ position: [-0.02, 0.19, 0], scale: [0.1, 0.16, 0.02], turn: 0.5 }],
    wiggle: 2.2,
  },
  // Tall, flat disc with sail fins top and bottom and a fan tail.
  medium: {
    body: [0.42, 0.36, 0.13],
    eye: { position: [0.24, 0.1, 0.09], size: 0.1 },
    tailAt: -0.38,
    tail: [{ position: [-0.13, 0, 0], scale: [0.27, 0.3, 0.03], turn: BACK }],
    fins: [
      { position: [-0.1, 0.4, 0], scale: [0.2, 0.42, 0.03], turn: 0.55 },
      { position: [-0.1, -0.4, 0], scale: [0.2, 0.42, 0.03], turn: Math.PI - 0.55 },
    ],
    wiggle: 1.5,
  },
  // Heavy grouper: fat body, underbite, spiked back, stubby tail.
  large: {
    body: [0.52, 0.36, 0.3],
    head: { position: [0.4, -0.16, 0], scale: [0.2, 0.1, 0.22] },
    eye: { position: [0.36, 0.14, 0.2], size: 0.09 },
    tailAt: -0.46,
    tail: [{ position: [-0.1, 0, 0], scale: [0.24, 0.24, 0.04], turn: BACK }],
    fins: [
      { position: [0.12, 0.38, 0], scale: [0.07, 0.2, 0.03], turn: 0.3 },
      { position: [-0.06, 0.4, 0], scale: [0.07, 0.22, 0.03], turn: 0.3 },
      { position: [-0.24, 0.36, 0], scale: [0.07, 0.18, 0.03], turn: 0.3 },
      { position: [0.1, -0.3, 0.2], scale: [0.1, 0.24, 0.03], turn: Math.PI - 0.7 },
      { position: [0.1, -0.3, -0.2], scale: [0.1, 0.24, 0.03], turn: Math.PI - 0.7 },
    ],
    wiggle: 1,
  },
};

const scratch = new THREE.Color();

export function Fish({ model, tint }: { model: FishModel; tint: string }) {
  const tail = useRef<THREE.Group>(null);
  const shape = SHAPES[model];
  const skin = toonTint(tint);
  const finSkin = toonTint('#' + scratch.set(tint).multiplyScalar(0.6).getHexString());

  useFrame(() => {
    tail.current!.rotation.y = Math.sin(TIME.value * shape.wiggle * Math.PI * 2) * 0.45;
  });

  const fins = (parts: Part[]) =>
    parts.map((part, i) => (
      <mesh key={i} geometry={fin} material={finSkin} position={part.position} rotation-z={part.turn} scale={part.scale} />
    ));
  const { position: eye, size } = shape.eye;

  return (
    <group>
      <mesh geometry={sphere} material={skin} scale={shape.body} />
      {shape.head && <mesh geometry={smallSphere} material={skin} position={shape.head.position} scale={shape.head.scale} />}
      {fins(shape.fins)}
      <group ref={tail} position-x={shape.tailAt}>
        {fins(shape.tail)}
      </group>
      {[1, -1].map((s) => (
        <group key={s} position={[eye[0], eye[1], eye[2] * s]}>
          <mesh geometry={smallSphere} material={MAT.bobberWhite} scale={size} />
          <mesh geometry={pupil} material={MAT.ink} position={[size * 0.25, 0, size * 0.6 * s]} scale={size * 0.55} />
        </group>
      ))}
    </group>
  );
}
