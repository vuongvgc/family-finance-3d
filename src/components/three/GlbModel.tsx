import { useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';

interface GlbModelProps {
  url: string;
  position?: [number, number, number];
  rotation?: [number, number, number];
  /** Uniform scale multiplier OR fit max bounding-box dimension when targetSize is set */
  scale?: number;
  /** If provided, scales the model so its largest dimension equals targetSize */
  targetSize?: number;
  /** Automatically center X/Z and rest bottom flush on y = 0 */
  ground?: boolean;
}

export function GlbModel({
  url,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  targetSize,
  ground = true,
}: GlbModelProps) {
  const { scene } = useGLTF(url);

  const { cloned, offset, computedScale } = useMemo(() => {
    const clone = scene.clone(true);
    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });

    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const finalScale = targetSize ? (targetSize / maxDim) * scale : scale;

    const computedOffset: [number, number, number] = ground
      ? [-center.x * finalScale, -box.min.y * finalScale, -center.z * finalScale]
      : [0, 0, 0];

    return {
      cloned: clone,
      offset: computedOffset,
      computedScale: finalScale,
    };
  }, [scene, scale, targetSize, ground]);

  return (
    <group position={position} rotation={rotation}>
      <primitive object={cloned} position={offset} scale={computedScale} />
    </group>
  );
}

// Preload core island models for instant transitions
const PRELOAD_URLS = [
  '/models/city-suburban/house.glb',
  '/models/city-commercial/shop.glb',
  '/models/city-commercial/library.glb',
  '/models/car/car.glb',
  '/models/city-commercial/parasol.glb',
  '/models/city-suburban/tree-large.glb',
  '/models/city-suburban/tree-small.glb',
];

for (const u of PRELOAD_URLS) {
  useGLTF.preload(u);
}
