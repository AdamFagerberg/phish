import * as THREE from 'three';

// Unit geometries shared by every object; meshes size them with `scale`.
export const sphere = new THREE.SphereGeometry(1, 10, 8);
export const smallSphere = new THREE.SphereGeometry(1, 6, 4);
export const cylinder = new THREE.CylinderGeometry(1, 1, 1, 8);
export const cone = new THREE.ConeGeometry(1, 1, 6);
export const box = new THREE.BoxGeometry(1, 1, 1);
/** Flat foam ring lying on the water (inner radius 1). */
export const foamRing = new THREE.RingGeometry(1, 1.3, 20).rotateX(-Math.PI / 2);
export const disc = new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2);

/** Height at which flat foam and shadow decals sit, just above the highest swell. */
export const DECAL_Y = 0.13;
