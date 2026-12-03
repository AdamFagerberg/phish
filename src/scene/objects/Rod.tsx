import { forwardRef, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';

import { MAT } from '../materials/toon';
import { cylinder } from './shapes';

const SEGMENTS = 6;
const SEGMENT_LENGTH = 0.37;
const TAPER = 0.78; // each segment is this much thinner than the one below it
const BASE_RADIUS = 0.03;
/** Forward lean of the rod (radians from vertical) when the phone is held upright. */
const REST_LEAN = 1.0;

// One tapered segment, pivoting at its lower end.
const segmentGeometry = new THREE.CylinderGeometry(TAPER, 1, 1, 6).translate(0, 0.5, 0);
const INDICES = Array.from({ length: SEGMENTS }, (_, i) => i);

export type RodHandle = {
  /** Orient the rod from the phone pose and bend it. `bend` is the total curl in radians. */
  pose(pitch: number, roll: number, bend: number): void;
  /** Writes the world position of the rod tip into `out`. */
  tip(out: THREE.Vector3): void;
};

export const Rod = forwardRef<RodHandle, { position: [number, number, number] }>(function Rod({ position }, ref) {
  const root = useRef<THREE.Group>(null);
  const segments = useRef<THREE.Group[]>([]);
  const tip = useRef<THREE.Object3D>(null);

  useImperativeHandle(ref, () => ({
    pose(pitch, roll, bend) {
      // Positive pitch (top of the phone tipped away) swings the tip forward and down toward
      // the sea; negative raises the rod toward the player. Positive roll leans it right.
      // tanh compresses the phone's range so the rod slows down near the edge of the view
      // instead of leaving it; the rod sits right of centre, so it has less room to the right.
      const lean = REST_LEAN + (pitch > 0 ? 0.5 * Math.tanh(pitch * 0.9) : 0.55 * Math.tanh(pitch * 1.1));
      const tilt = roll > 0 ? 0.38 * Math.tanh(roll / 0.38) : 0.6 * Math.tanh(roll / 0.6);
      root.current!.rotation.set(-lean, 0, 0.1 - tilt);
      // Leaning right would carry the whole rod past the right edge, so the grip slides left.
      root.current!.position.x = position[0] - 0.75 * Math.max(tilt, 0);
      // The thin end bends more than the butt.
      for (let i = 1; i < SEGMENTS; i++) segments.current[i].rotation.x = (-bend * (i + 1)) / 20;
      root.current!.updateWorldMatrix(true, true);
    },
    tip(out) {
      out.setFromMatrixPosition(tip.current!.matrixWorld);
    },
  }));

  // Segments nest, so rotating one carries everything above it.
  let chain = <object3D ref={tip} position-y={SEGMENT_LENGTH} />;
  for (const i of INDICES.slice().reverse()) {
    const radius = BASE_RADIUS * TAPER ** i;
    chain = (
      <group
        ref={(group) => {
          if (group) segments.current[i] = group;
        }}
        position-y={i ? SEGMENT_LENGTH : 0}
      >
        <mesh geometry={segmentGeometry} material={MAT.rod} scale={[radius, SEGMENT_LENGTH, radius]} />
        {chain}
      </group>
    );
  }

  return (
    <group ref={root} position={position} rotation-order="ZXY">
      {chain}
      {/* cork grip and reel */}
      <mesh geometry={cylinder} material={MAT.sand} position-y={-0.12} scale={[0.034, 0.34, 0.034]} />
      <mesh geometry={cylinder} material={MAT.bobberWhite} position={[-0.05, 0.12, 0]} rotation-z={Math.PI / 2} scale={[0.06, 0.05, 0.06]} />
    </group>
  );
});
