import { useFrame } from '@react-three/fiber/native';
import { useRef } from 'react';
import * as THREE from 'three';

import { MAT, PALETTE } from '../materials/toon';

const domeGeometry = new THREE.SphereGeometry(450, 16, 12);
const domeMaterial = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: {
    uTop: { value: new THREE.Color(PALETTE.skyTop) },
    uHorizon: { value: new THREE.Color(PALETTE.skyHorizon) },
    uSea: { value: new THREE.Color(PALETTE.seaFar) },
    uSun: { value: new THREE.Vector3(-0.19, 0.42, -1).normalize() },
  },
  vertexShader: /* glsl */ `
    varying vec3 vDir;
    void main() {
      vDir = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  // Below the horizon the dome continues the far sea colour, so the sea plane needs no fog.
  fragmentShader: /* glsl */ `
    uniform vec3 uTop;
    uniform vec3 uHorizon;
    uniform vec3 uSea;
    uniform vec3 uSun;
    varying vec3 vDir;
    void main() {
      vec3 dir = normalize(vDir);
      float h = dir.y;
      vec3 sky = mix(uHorizon, uTop, pow(clamp(h * 2.2, 0.0, 1.0), 0.6));
      // Sun: a hard disc with a soft glow, painted straight into the sky.
      float sun = dot(dir, uSun);
      sky += vec3(1.0, 0.97, 0.8) * (smoothstep(0.9988, 0.999, sun) + pow(max(sun, 0.0), 90.0) * 0.5);
      gl_FragColor = vec4(mix(uSea, sky, step(0.0, h)), 1.0);
      #include <colorspace_fragment>
    }
  `,
});

// Cloud puff: a dome with a flat underside, which the light leaves in the shadow tone.
const puffProfile = [new THREE.Vector2(0, 0), new THREE.Vector2(1, 0)];
for (let i = 1; i <= 5; i++) {
  const a = (i / 5) * Math.PI * 0.5;
  puffProfile.push(new THREE.Vector2(Math.cos(a), Math.sin(a)));
}
const puffGeometry = new THREE.LatheGeometry(puffProfile, 12);

// [x offset, y offset, z offset, radius] per puff.
const PUFFS: [number, number, number, number][] = [
  [0, 0, 0, 22],
  [-24, 0, 2, 15],
  [22, 0, -2, 16],
  [42, 0, 1, 10],
];
// [x, y, z, scale, speed] per cloud.
const CLOUDS: [number, number, number, number, number][] = [
  [-60, 95, -330, 1.1, 0.8],
  [70, 62, -360, 0.8, 0.55],
  [-150, 48, -380, 0.7, 0.45],
  [140, 120, -300, 1.0, 0.95],
];
const WRAP = 230;

export function Sky() {
  const clouds = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    const list = clouds.current!.children;
    for (let i = 0; i < list.length; i++) {
      const cloud = list[i];
      cloud.position.x += CLOUDS[i][4] * delta;
      if (cloud.position.x > WRAP) cloud.position.x = -WRAP;
    }
  });

  return (
    <>
      <mesh geometry={domeGeometry} material={domeMaterial} renderOrder={-2} />
      <group ref={clouds}>
        {CLOUDS.map(([x, y, z, scale], i) => (
          <group key={i} position={[x, y, z]} scale={scale}>
            {PUFFS.map(([px, py, pz, r], j) => (
              <mesh key={j} geometry={puffGeometry} material={MAT.cloud} position={[px, py, pz]} scale={[r, r * 0.75, r]} />
            ))}
          </group>
        ))}
      </group>
    </>
  );
}
