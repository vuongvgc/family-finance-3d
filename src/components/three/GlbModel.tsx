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

interface CachedBounds {
  maxDim: number;
  centerX: number;
  centerZ: number;
  minY: number;
}

// Cache bounding box measurements per GLB URL so vertex buffers are never re-scanned on room switches!
const BOUNDS_CACHE = new Map<string, CachedBounds>();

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
    const shouldCastShadow = !url.includes('/rug.glb');
    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = shouldCastShadow;
        mesh.receiveShadow = true;
      }
    });

    let bounds = BOUNDS_CACHE.get(url);
    if (!bounds) {
      const box = new THREE.Box3().setFromObject(clone);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      bounds = {
        maxDim: Math.max(size.x, size.y, size.z) || 1,
        centerX: center.x,
        centerZ: center.z,
        minY: box.min.y,
      };
      BOUNDS_CACHE.set(url, bounds);
    }

    const finalScale = targetSize ? (targetSize / bounds.maxDim) * scale : scale;

    const computedOffset: [number, number, number] = ground
      ? [-bounds.centerX * finalScale, -bounds.minY * finalScale, -bounds.centerZ * finalScale]
      : [0, 0, 0];

    return {
      cloned: clone,
      offset: computedOffset,
      computedScale: finalScale,
    };
  }, [url, scene, scale, targetSize, ground]);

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
