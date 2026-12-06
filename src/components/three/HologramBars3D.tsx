import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ZONES, type ZoneId } from '../../types/finance';

interface HologramBars3DProps {
  visible: boolean;
  zoneTotals: Record<ZoneId, number>;
}

const BAR_POSITIONS: Record<ZoneId, [number, number, number]> = {
  home: [-0.7, 0.02, -2.65],
  daily: [4.2, 0.02, 1.0],
  car: [3.15, 0.02, 2.35],
  motorbike: [0.1, 0.02, 3.25],
  shopping: [3.75, 0.02, -1.65],
  education: [-4.25, 0.02, -1.3],
  travel: [-3.65, 0.02, 2.75],
};

function AnimatedPillar({
  position,
  targetHeight,
  color,
}: {
  position: [number, number, number];
  targetHeight: number;
  color: string;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const capRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const h = Math.max(0.18, targetHeight);
    if (meshRef.current) {
      meshRef.current.scale.y = THREE.MathUtils.lerp(meshRef.current.scale.y, h, 0.1);
      meshRef.current.position.y = meshRef.current.scale.y / 2;
    }
    if (capRef.current && meshRef.current) {
      capRef.current.position.y =
        meshRef.current.scale.y + 0.12 + Math.sin(clock.getElapsedTime() * 3) * 0.04;
      capRef.current.rotation.y += 0.04;
    }
  });

  return (
    <group position={position}>
      {/* Glowing Base Ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[0.26, 0.36, 24]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.85}
          transparent
          opacity={0.85}
        />
      </mesh>

      {/* Translucent Crystal Energy Pillar */}
      <mesh ref={meshRef} scale={[1, 0.01, 1]}>
        <cylinderGeometry args={[0.22, 0.24, 1, 20]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.5}
          roughness={0.15}
          metalness={0.2}
          transparent
          opacity={0.68}
        />
      </mesh>

      {/* Floating Diamond Cap */}
      <mesh ref={capRef} position={[0, 0.2, 0]}>
        <octahedronGeometry args={[0.13, 0]} />
        <meshStandardMaterial color="#ffffff" emissive={color} emissiveIntensity={0.9} />
      </mesh>
    </group>
  );
}

export function HologramBars3D({ visible, zoneTotals }: HologramBars3DProps) {
  if (!visible) return null;

  const maxSpend = Math.max(...Object.values(zoneTotals), 1);

  return (
    <group>
      {(Object.keys(ZONES) as ZoneId[]).map((zId) => {
        const amount = zoneTotals[zId];
        const normalized = amount > 0 ? 0.35 + (amount / maxSpend) * 2.85 : 0.15;
        return (
          <AnimatedPillar
            key={zId}
            position={BAR_POSITIONS[zId]}
            targetHeight={normalized}
            color={ZONES[zId].color}
          />
        );
      })}
    </group>
  );
}
