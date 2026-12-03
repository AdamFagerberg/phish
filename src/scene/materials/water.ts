import * as THREE from 'three';

import { PALETTE } from './toon';

/** Scene clock shared by every custom shader; Scene.tsx advances it once per frame. */
export const TIME = { value: 0 };

/** Height of the sea surface at a world position. Mirrors `swell` in the vertex shader. */
export function waveHeight(x: number, z: number, t: number): number {
  return Math.sin(x * 0.35 + t * 0.9) * 0.05 + Math.sin(z * 0.5 - t * 1.1 + x * 0.15) * 0.04;
}

const vertexShader = /* glsl */ `
uniform float uTime;
varying vec3 vWorld;

float swell(vec2 p, float t) {
  return sin(p.x * 0.35 + t * 0.9) * 0.05 + sin(p.y * 0.5 - t * 1.1 + p.x * 0.15) * 0.04;
}

void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  world.y += swell(world.xz, uTime);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const fragmentShader = /* glsl */ `
uniform float uTime;
uniform vec3 uNear;
uniform vec3 uFar;
uniform vec3 uFoam;
varying vec3 vWorld;

float hash(float n) {
  return fract(sin(n * 127.1) * 43758.5453);
}

// Rows of short wavy dashes drifting sideways. p is in row units: one row per unit of p.y.
float foamLines(vec2 p, float t) {
  float row = floor(p.y);
  float h = hash(row);
  float x = p.x + t * (0.1 + 0.2 * h) * (h > 0.5 ? 1.0 : -1.0) + h * 37.0;
  float y = fract(p.y) - 0.5 - 0.16 * sin(x * 1.3 + h * 6.28);
  float line = 1.0 - smoothstep(0.03, 0.03 + fwidth(p.y), abs(y));
  // Each row is cut into cells; a cell holds one dash of random length, or none.
  float cell = floor(x / 3.0);
  float fx = fract(x / 3.0);
  float r = hash(cell + row * 17.0);
  float len = 0.25 + 0.6 * r;
  float ax = fwidth(p.x) / 3.0;
  float dash = smoothstep(0.05, 0.05 + ax, fx) * (1.0 - smoothstep(len, len + ax, fx)) * step(0.45, r);
  return line * dash;
}

void main() {
  float dist = distance(vWorld.xz, cameraPosition.xz);
  vec3 color = mix(uNear, uFar, smoothstep(3.0, 90.0, dist));
  // Two scales of lines: fine ones near the dock, coarse ones out to the horizon.
  float foam = foamLines(vWorld.xz / 2.4, uTime) * (1.0 - smoothstep(22.0, 45.0, dist));
  foam += foamLines(vWorld.xz / 8.0 + 13.0, uTime * 0.4) * smoothstep(14.0, 30.0, dist) * (1.0 - smoothstep(90.0, 135.0, dist));
  gl_FragColor = vec4(mix(color, uFoam, min(foam, 1.0)), 1.0);
  #include <colorspace_fragment>
}
`;

export const waterMaterial = new THREE.ShaderMaterial({
  vertexShader,
  fragmentShader,
  uniforms: {
    uTime: TIME,
    uNear: { value: new THREE.Color(PALETTE.seaNear) },
    uFar: { value: new THREE.Color(PALETTE.seaFar) },
    uFoam: { value: new THREE.Color(PALETTE.foam) },
  },
});
