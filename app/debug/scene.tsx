import { Canvas, useFrame } from '@react-three/fiber/native';
import { useMemo, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import * as THREE from 'three';

// Phase 0 3D spike: toon-shaded rotating mesh. Package D replaces this screen.

function Spinner({ onFps }: { onFps: (fps: number) => void }) {
  const mesh = useRef<THREE.Mesh>(null);
  const frames = useRef({ count: 0, time: 0 });

  // Hard two-step ramp: one shadow tone, one lit tone, no interpolation.
  const gradientMap = useMemo(() => {
    const texture = new THREE.DataTexture(new Uint8Array([120, 255]), 2, 1, THREE.RedFormat);
    texture.minFilter = THREE.NearestFilter;
    texture.magFilter = THREE.NearestFilter;
    texture.needsUpdate = true;
    return texture;
  }, []);

  useFrame(({ gl }, delta) => {
    const f = frames.current;
    // expo-gl queues GL commands and runs them on its own thread without back-pressure,
    // so useFrame can tick at 60 Hz while nothing reaches the screen (the iOS simulator
    // renders in software at a few fps and falls behind forever, showing a blank view).
    // A synchronous GL call waits for that thread, which keeps the picture current and
    // makes the readout below count frames that were really drawn.
    gl.getContext().getError();

    if (mesh.current) {
      mesh.current.rotation.x += delta * 0.6;
      mesh.current.rotation.y += delta;
    }
    f.count += 1;
    f.time += delta;
    if (f.time >= 1) {
      onFps(Math.round(f.count / f.time));
      f.count = 0;
      f.time = 0;
    }
  });

  return (
    <mesh ref={mesh}>
      <torusKnotGeometry args={[1, 0.35, 96, 16]} />
      <meshToonMaterial color="#F03A2E" gradientMap={gradientMap} />
    </mesh>
  );
}

export default function SceneDebug() {
  const [fps, setFps] = useState(0);
  return (
    <View style={{ flex: 1 }}>
      <Canvas camera={{ position: [0, 0, 5] }}>
        <color attach="background" args={['#2E9BF0']} />
        <directionalLight position={[-3, 4, 5]} intensity={3} />
        <Spinner onFps={setFps} />
      </Canvas>
      <Text style={{ position: 'absolute', bottom: 40, left: 16, color: '#FFFFFF', fontSize: 16 }}>{fps} fps</Text>
    </View>
  );
}
