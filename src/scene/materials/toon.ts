import * as THREE from 'three';

// Palette from PLAN.md section 5.
export const PALETTE = {
  skyTop: '#2E9BF0',
  skyHorizon: '#BFE9FF',
  cloud: '#FFFFFF',
  cloudShadow: '#CFE6F7',
  seaNear: '#1FA3E0',
  seaFar: '#0B5FB0',
  foam: '#FFFFFF',
  grass: '#5CC84A',
  grassShadow: '#2F8F3A',
  sand: '#F2D58A',
  sandShadow: '#D4A95A',
  wood: '#B9783A',
  woodShadow: '#7E4A22',
  rod: '#8A5A2B',
  rodShadow: '#5B3817',
  bobberRed: '#F03A2E',
  bobberRedShadow: '#B3221A',
  bobberWhite: '#FFFFFF',
  bobberWhiteShadow: '#D9DDE3',
  ink: '#1B2F4B',
  panel: '#FFF6DC',
} as const;

// The one light in the scene: fixed, from the upper left and a little behind the camera.
export const LIGHT_POSITION: [number, number, number] = [-4, 6, 3];
// MeshToonMaterial multiplies the light by colour / PI, so PI gives a factor of exactly 1.
export const LIGHT_INTENSITY = Math.PI;

// Hard two-step ramp: 0 where the surface faces away from the light, 1 where it faces it.
const ramp = new THREE.DataTexture(new Uint8Array([0, 255]), 2, 1, THREE.RedFormat);
ramp.minFilter = THREE.NearestFilter;
ramp.magFilter = THREE.NearestFilter;
ramp.needsUpdate = true;

const cache = new Map<string, THREE.MeshToonMaterial>();

/**
 * Shared two-tone toon material that lands exactly on the given lit and shadow colours.
 * The shadow tone is the emissive term (it plays the role of the ambient light, so the
 * scene has no AmbientLight) and the directional light adds the difference up to the lit tone.
 */
export function toon(lit: string, shadow: string): THREE.MeshToonMaterial {
  const key = lit + shadow;
  let material = cache.get(key);
  if (!material) {
    const emissive = new THREE.Color(shadow);
    material = new THREE.MeshToonMaterial({
      color: new THREE.Color(lit).sub(emissive),
      emissive,
      gradientMap: ramp,
    });
    cache.set(key, material);
  }
  return material;
}

/** Toon material for a single colour; the shadow tone is a darker, slightly cooler version. */
export function toonTint(tint: string): THREE.MeshToonMaterial {
  const shadow = new THREE.Color(tint).multiply(SHADE);
  return toon(tint, '#' + shadow.getHexString());
}
const SHADE = new THREE.Color(0.55, 0.6, 0.75);

export const MAT = {
  cloud: toon(PALETTE.cloud, PALETTE.cloudShadow),
  grass: toon(PALETTE.grass, PALETTE.grassShadow),
  sand: toon(PALETTE.sand, PALETTE.sandShadow),
  wood: toon(PALETTE.wood, PALETTE.woodShadow),
  woodAlt: toon('#A9692F', PALETTE.woodShadow), // every other dock plank, so the planks read
  woodDark: toon(PALETTE.woodShadow, PALETTE.rodShadow),
  rod: toon(PALETTE.rod, PALETTE.rodShadow),
  bobberRed: toon(PALETTE.bobberRed, PALETTE.bobberRedShadow),
  bobberWhite: toon(PALETTE.bobberWhite, PALETTE.bobberWhiteShadow),
  foam: new THREE.MeshBasicMaterial({ color: PALETTE.foam }),
  ink: new THREE.MeshBasicMaterial({ color: PALETTE.ink }),
};
