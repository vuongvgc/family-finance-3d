import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { IS_MOBILE_DEVICE } from '../../lib/devicePerf';

interface Fireworks3DProps {
  active: boolean;
}

const FIREWORK_GEO = new THREE.SphereGeometry(0.075, 6, 6);
const SPARK_COUNT = IS_MOBILE_DEVICE ? 12 : 18;
const SPARK_DUMMY = new THREE.Object3D();

const BURST_SPECS = [
  { center: [-3.2, 5.1, -4.5] as [number, number, number], color: '#facc15', offset: 0, period: 2.6 },
  { center: [2.8, 5.6, -4.2] as [number, number, number], color: '#f43f5e', offset: 0.9, period: 2.8 },
  { center: [0.2, 6.0, -5.2] as [number, number, number], color: '#38bdf8', offset: 1.7, period: 3.0 },
];

function FireworkBurst({
  center,
  color,
  offset,
  period,
}: {
  center: [number, number, number];
  color: string;
  offset: number;
  period: number;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const sparkMat = useMemo(() => new THREE.MeshBasicMaterial({ color }), [color]);

  const directions = useMemo(
    () =>
      Array.from({ length: SPARK_COUNT }).map((_, i) => {
        const phi = Math.acos(1 - (2 * (i + 0.5)) / SPARK_COUNT);
        const theta = Math.PI * (1 + Math.sqrt(5)) * i;
        return new THREE.Vector3(
          Math.sin(phi) * Math.cos(theta),
          Math.cos(phi),
          Math.sin(phi) * Math.sin(theta)
        );
      }),
    []
  );

  useFrame(({ clock }) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const cycle = ((clock.getElapsedTime() + offset) % period) / period;

    // 0..0.72: spherical expansion + gravity droop; 0.72..1: rest
    const visible = cycle < 0.72;
    mesh.visible = visible;
    if (!visible) return;

    const p = cycle / 0.72;
    const radius = Math.sin(p * Math.PI * 0.5) * 1.45;
    const droop = p * p * 0.65;
    const scale = Math.max(0.01, (1 - p) * 1.25);

    for (let idx = 0; idx < SPARK_COUNT; idx++) {
      const dir = directions[idx];
      SPARK_DUMMY.position.set(dir.x * radius, dir.y * radius - droop, dir.z * radius);
      SPARK_DUMMY.scale.setScalar(scale);
      SPARK_DUMMY.updateMatrix();
      mesh.setMatrixAt(idx, SPARK_DUMMY.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[FIREWORK_GEO, sparkMat, SPARK_COUNT]}
      position={center}
      frustumCulled={false}
    />
  );
}

export function Fireworks3D({ active }: Fireworks3DProps) {
  if (!active) return null;
  return (
    <group>
      {BURST_SPECS.map((spec, idx) => (
        <FireworkBurst key={idx} {...spec} />
      ))}
    </group>
  );
}
