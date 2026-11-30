import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface Fireworks3DProps {
  active: boolean;
}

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
  const groupRef = useRef<THREE.Group>(null);

  const directions = useMemo(
    () =>
      Array.from({ length: 18 }).map((_, i) => {
        const phi = Math.acos(1 - (2 * (i + 0.5)) / 18);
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
    if (!groupRef.current) return;
    const cycle = ((clock.getElapsedTime() + offset) % period) / period;

    // 0..0.72: spherical expansion + gravity droop; 0.72..1: rest
    const visible = cycle < 0.72;
    groupRef.current.visible = visible;
    if (!visible) return;

    const p = cycle / 0.72;
    const radius = Math.sin(p * Math.PI * 0.5) * 1.45;
    const droop = p * p * 0.65;
    const scale = Math.max(0.01, (1 - p) * 1.25);

    groupRef.current.children.forEach((child, idx) => {
      const dir = directions[idx];
      if (!dir) return;
      child.position.set(
        dir.x * radius,
        dir.y * radius - droop,
        dir.z * radius
      );
      child.scale.setScalar(scale);
    });
  });

  return (
    <group ref={groupRef} position={center}>
      {directions.map((_, idx) => (
        <mesh key={idx}>
          <sphereGeometry args={[0.075, 8, 8]} />
          <meshStandardMaterial
            color={color}
            emissive={color}
            emissiveIntensity={1.4}
          />
        </mesh>
      ))}
    </group>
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
