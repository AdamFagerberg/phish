import * as THREE from 'three';

import { waterMaterial } from '../materials/water';

const geometry = new THREE.PlaneGeometry(300, 300, 72, 72).rotateX(-Math.PI / 2);

export function Sea() {
  return <mesh geometry={geometry} material={waterMaterial} />;
}
