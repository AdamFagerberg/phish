import { forwardRef } from 'react';
import * as THREE from 'three';

import { MAT } from '../materials/toon';
import { cylinder, foamRing } from './shapes';

const RADIUS = 0.2;
const topGeometry = new THREE.SphereGeometry(1, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2);
const bottomGeometry = new THREE.SphereGeometry(1, 10, 4, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);

/** Two-colour float. The group origin is its waterline; child 0 is the foam edge. */
export const Bobber = forwardRef<THREE.Group>(function Bobber(_, ref) {
  return (
    <group ref={ref}>
      <mesh geometry={foamRing} material={MAT.foam} position-y={0.02} scale={RADIUS * 1.15} />
      <mesh geometry={topGeometry} material={MAT.bobberRed} scale={RADIUS} />
      <mesh geometry={bottomGeometry} material={MAT.bobberWhite} scale={RADIUS} />
      <mesh geometry={cylinder} material={MAT.bobberWhite} position-y={RADIUS * 1.2} scale={[0.025, RADIUS * 0.7, 0.025]} />
      <mesh geometry={cylinder} material={MAT.bobberRed} position-y={RADIUS * 1.65} scale={[0.04, 0.07, 0.04]} />
    </group>
  );
});
