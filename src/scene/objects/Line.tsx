import { forwardRef, useMemo } from 'react';
import * as THREE from 'three';

import { MAT } from '../materials/toon';
import { DECAL_Y } from './shapes';

const POINTS = 20;
/** Ribbon width per metre of distance from the camera, so the line keeps a constant width on screen. */
const WIDTH = 0.0022;

const lineMaterial = new THREE.MeshBasicMaterial({ color: MAT.foam.color, side: THREE.DoubleSide });

const point = new THREE.Vector3();
const previous = new THREE.Vector3();
const side = new THREE.Vector3();
const view = new THREE.Vector3();

function createGeometry() {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(POINTS * 2 * 3), 3));
  const index: number[] = [];
  for (let i = 0; i < POINTS - 1; i++) {
    const a = i * 2;
    index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  geometry.setIndex(index);
  return geometry;
}

/**
 * Rewrites the ribbon in place: a camera-facing strip from `from` to `to` that hangs by `sag`
 * metres in the middle (never below the water) and vibrates sideways by `jitter` metres.
 */
export function updateLine(
  mesh: THREE.Mesh,
  from: THREE.Vector3,
  to: THREE.Vector3,
  sag: number,
  jitter: number,
  time: number,
  camera: THREE.Vector3,
) {
  const position = mesh.geometry.attributes.position as THREE.BufferAttribute;
  const floor = Math.min(to.y, DECAL_Y);
  previous.copy(from);
  for (let i = 0; i < POINTS; i++) {
    const t = i / (POINTS - 1);
    // The slack hangs toward the far end (peak of 1 at t = 2/3), so a line that reaches the
    // water touches down out by the bobber instead of folding back toward the camera.
    const belly = 6.75 * t * t * (1 - t);
    point.lerpVectors(from, to, t);
    // Smooth floor: slack that reaches the water curves into it and lies flat.
    const above = point.y - sag * belly - floor;
    point.y = floor + 0.5 * (above + Math.sqrt(above * above + 0.06)) - 0.122 * Math.max(1 - Math.abs(above) * 3, 0);
    // Seen almost end-on, a line that only droops folds into a sharp V on screen, so slack
    // also drifts sideways into an open curve.
    point.x += (Math.sin(time * 55 + t * 9) * jitter - sag * 0.12) * 4 * t * (1 - t);
    // Offset each point sideways, perpendicular to both the line and the view direction.
    view.subVectors(point, camera);
    side.subVectors(i ? point : to, i ? previous : from).cross(view).normalize().multiplyScalar(view.length() * WIDTH);
    position.setXYZ(i * 2, point.x - side.x, point.y - side.y, point.z - side.z);
    position.setXYZ(i * 2 + 1, point.x + side.x, point.y + side.y, point.z + side.z);
    previous.copy(point);
  }
  position.needsUpdate = true;
}

export const Line = forwardRef<THREE.Mesh>(function Line(_, ref) {
  // Own geometry (it is rewritten every frame); never culled because its bounds are stale.
  const geometry = useMemo(createGeometry, []);
  return <mesh ref={ref} geometry={geometry} material={lineMaterial} frustumCulled={false} />;
});
