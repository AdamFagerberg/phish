import * as THREE from 'three';

import { MAT } from '../materials/toon';
import { DECAL_Y, disc, sphere } from './shapes';

const trunkGeometry = new THREE.TubeGeometry(
  new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.4, 4.5, 0), new THREE.Vector3(2.4, 8.5, 0)),
  5,
  0.38,
  5,
);
const LEAVES = [0, 1, 2, 3, 4];

function Palm({ position, turn, scale }: { position: [number, number, number]; turn: number; scale: number }) {
  return (
    <group position={position} rotation-y={turn} scale={scale}>
      <mesh geometry={trunkGeometry} material={MAT.wood} />
      <group position={[2.4, 8.5, 0]}>
        {LEAVES.map((i) => (
          <group key={i} rotation-y={(i / LEAVES.length) * Math.PI * 2}>
            <mesh geometry={sphere} material={MAT.grass} position={[2.3, -0.5, 0]} rotation-z={-0.5} scale={[2.8, 0.35, 1.1]} />
          </group>
        ))}
      </group>
    </group>
  );
}

export function Island() {
  return (
    <group position={[-9, 0, -110]} scale={0.85}>
      <mesh geometry={disc} material={MAT.foam} position-y={DECAL_Y} scale={[26, 1, 16.5]} />
      <mesh geometry={sphere} material={MAT.sand} scale={[24, 2.4, 15]} />
      <mesh geometry={sphere} material={MAT.grass} position={[-2, 1, 0]} scale={[15, 7, 9]} />
      <mesh geometry={sphere} material={MAT.grass} position={[10, 1, 1]} scale={[8, 4, 6]} />
      <Palm position={[-6, 6.5, 2]} turn={0.4} scale={1.25} />
      <Palm position={[3, 5.5, 3]} turn={2.6} scale={1} />
      <Palm position={[12, 3.5, 2]} turn={-0.6} scale={0.85} />
    </group>
  );
}
