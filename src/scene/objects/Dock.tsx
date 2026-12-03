import { MAT } from '../materials/toon';
import { DECAL_Y, box, cylinder, foamRing } from './shapes';

/** Height of the walking surface above the sea. */
export const DECK_Y = 0.6;
/** z of the seaward end of the dock. */
export const DOCK_END_Z = -3.2;

const PLANK_PITCH = 0.5;
const PLANKS = Array.from({ length: 11 }, (_, i) => i);
const POSTS: [number, number][] = [
  [-0.6, DOCK_END_Z + 0.25],
  [0.6, DOCK_END_Z + 0.25],
  [-0.6, 0.2],
  [0.6, 0.2],
];

export function Dock() {
  return (
    <group>
      {PLANKS.map((i) => (
        <mesh
          key={i}
          geometry={box}
          material={i % 2 ? MAT.wood : MAT.woodAlt}
          position={[i % 2 ? 0.04 : -0.03, DECK_Y - 0.04, DOCK_END_Z + PLANK_PITCH * (i + 0.5)]}
          rotation-y={i % 3 ? 0.015 : -0.025}
          scale={[i % 3 ? 1.22 : 1.3, 0.08, PLANK_PITCH - 0.07]}
        />
      ))}
      {/* joists: they also turn the gaps between planks into dark lines */}
      {[-0.35, 0.35].map((x) => (
        <mesh key={x} geometry={box} material={MAT.woodDark} position={[x, DECK_Y - 0.14, DOCK_END_Z + 2.7]} scale={[0.5, 0.12, 5.3]} />
      ))}
      {POSTS.map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh geometry={cylinder} material={MAT.wood} position-y={0.3} scale={[0.12, 1.6, 0.12]} />
          <mesh geometry={foamRing} material={MAT.foam} position-y={DECAL_Y} scale={0.15} />
        </group>
      ))}
    </group>
  );
}
