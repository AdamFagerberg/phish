import { forwardRef, useMemo } from 'react';
import * as THREE from 'three';

import { MAT, PALETTE } from '../materials/toon';
import { DECAL_Y, disc } from './shapes';

// ── Foam rings ────────────────────────────────────────────────────────────────────────────
// Expanding rings on the water. They do not fade: the band gets thinner until it is gone.

const RING_SECONDS = 0.9;
const quad = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
const ringMaterial = new THREE.ShaderMaterial({
  uniforms: { uLife: { value: 0 } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uLife;
    varying vec2 vUv;
    void main() {
      float d = length(vUv - 0.5) * 2.0;
      if (d > 1.0 || d < mix(0.6, 1.0, uLife)) discard;
      gl_FragColor = vec4(1.0);
    }
  `,
});
const RING_POOL = [0, 1, 2, 3, 4];

type RingMesh = THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;

export const FoamRings = forwardRef<THREE.Group>(function FoamRings(_, ref) {
  // One material per ring: each carries its own uLife. They share one shader program.
  const materials = useMemo(() => RING_POOL.map(() => ringMaterial.clone()), []);
  return (
    <group ref={ref}>
      {materials.map((material, i) => (
        <mesh key={i} geometry={quad} material={material} visible={false} />
      ))}
    </group>
  );
});

/** Starts a ring of final radius `size` metres, reusing the oldest one in the pool. */
export function spawnRing(pool: THREE.Group, x: number, z: number, size: number) {
  const next = ((pool.userData.next as number | undefined) ?? 0) % pool.children.length;
  pool.userData.next = next + 1;
  const ring = pool.children[next];
  ring.position.set(x, DECAL_Y, z);
  ring.userData.life = 0;
  ring.userData.size = size;
  ring.visible = true;
}

export function updateRings(pool: THREE.Group, dt: number) {
  for (let i = 0; i < pool.children.length; i++) {
    const ring = pool.children[i] as RingMesh;
    if (!ring.visible) continue;
    const life = (ring.userData.life as number) + dt / RING_SECONDS;
    ring.userData.life = life;
    if (life >= 1) {
      ring.visible = false;
      continue;
    }
    ring.material.uniforms.uLife.value = life;
    ring.scale.setScalar((ring.userData.size as number) * (0.25 + 0.75 * (1 - (1 - life) * (1 - life))));
  }
}

// ── Splash ────────────────────────────────────────────────────────────────────────────────
// A crown of curled white petals that pops up, spreads and shrinks away.

const SPLASH_SECONDS = 0.6;
// Quarter-and-a-bit of a torus, turned so it rises from the water and curls outward.
const petal = new THREE.TorusGeometry(1, 0.2, 4, 6, Math.PI * 0.6).rotateY(Math.PI).translate(1.25, 0, 0);
const PETALS = [0, 1, 2, 3, 4, 5];

export const Splash = forwardRef<THREE.Group>(function Splash(_, ref) {
  return (
    <group ref={ref} visible={false}>
      {PETALS.map((i) => (
        <mesh key={i} geometry={petal} material={MAT.cloud} rotation-y={(i / PETALS.length) * Math.PI * 2} scale={i % 2 ? 1 : 0.7} />
      ))}
    </group>
  );
});

export function triggerSplash(splash: THREE.Group, x: number, z: number, size: number) {
  splash.position.set(x, 0, z);
  splash.userData.life = 0;
  splash.userData.size = size;
  splash.visible = true;
}

export function updateSplash(splash: THREE.Group, dt: number) {
  if (!splash.visible) return;
  const life = (splash.userData.life as number) + dt / SPLASH_SECONDS;
  splash.userData.life = life;
  if (life >= 1) {
    splash.visible = false;
    return;
  }
  const out = (life - 0.15) / 0.85;
  const pop = (life < 0.15 ? life / 0.15 : 1 - out * out) * (splash.userData.size as number);
  const spread = pop * (0.25 + 0.3 * life);
  splash.scale.set(spread, pop * (0.3 + 0.25 * Math.sin(life * Math.PI)), spread);
}

// ── Fish shadow ───────────────────────────────────────────────────────────────────────────
// Flat dark shape on the surface, about one unit long, nose toward +X.

const shadowMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(PALETTE.seaFar).multiplyScalar(0.7) });
const tailGeometry = new THREE.CircleGeometry(1, 3).rotateX(-Math.PI / 2);

export const FishShadow = forwardRef<THREE.Group>(function FishShadow(_, ref) {
  return (
    <group ref={ref} visible={false}>
      <mesh geometry={disc} material={shadowMaterial} scale={[0.42, 1, 0.17]} />
      <mesh geometry={tailGeometry} material={shadowMaterial} position-x={-0.48} scale={[0.2, 1, 0.2]} />
    </group>
  );
});
