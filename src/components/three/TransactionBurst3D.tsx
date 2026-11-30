import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { ZoneId } from '../../types/finance';

export interface BurstEvent {
  id: number;
  zone: ZoneId;
  isSavings: boolean;
  color: string;
}

const ZONE_COORDS: Record<ZoneId, [number, number, number]> = {
  home: [-0.7, 0.8, -1.35],
  car: [1.95, 0.5, 1.85],
  motorbike: [0.1, 0.45, 2.4],
  shopping: [2.6, 0.8, -1.25],
  education: [-3.35, 0.8, -0.7],
  travel: [-2.7, 0.7, 2.15],
};

export function TransactionBurst3D({ burst }: { burst: BurstEvent | null }) {
  if (!burst) return null;
  return <BurstInstance key={burst.id} burst={burst} />;
}

function BurstInstance({ burst }: { burst: BurstEvent }) {
  const startTime = useRef<number | null>(null);
  const groupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const target = ZONE_COORDS[burst.zone];

  const particles = useMemo(() => {
    const count = burst.isSavings ? 16 : 12;
    return Array.from({ length: count }).map((_, i) => {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const radius = 1.1 + Math.random() * 1.4;
      return {
        startX: target[0] + Math.cos(angle) * radius,
        startY: target[1] + 2.8 + Math.random() * 1.4,
        startZ: target[2] + Math.sin(angle) * radius,
        peakY: target[1] + 3.4 + Math.random() * 1.0,
        delay: i * 0.035,
        spin: (Math.random() - 0.5) * 10,
      };
    });
  }, [burst.isSavings, target]);

  useFrame(({ clock }) => {
    if (startTime.current === null) {
      startTime.current = clock.getElapsedTime();
    }
    const elapsed = clock.getElapsedTime() - startTime.current;
    const duration = 1.45;

    if (groupRef.current) {
      groupRef.current.children.forEach((child, idx) => {
        const p = particles[idx];
        if (!p) return;
        const t = Math.max(0, Math.min(1, (elapsed - p.delay) / 0.85));
        if (t <= 0 || elapsed > duration) {
          child.visible = false;
          return;
        }
        child.visible = true;
        // Parabolic arc into the target building/vehicle
        const ease = 1 - Math.pow(1 - t, 2);
        child.position.x = THREE.MathUtils.lerp(p.startX, target[0], ease);
        child.position.z = THREE.MathUtils.lerp(p.startZ, target[2], ease);
        const arcY = (1 - t) * (1 - t) * p.startY + 2 * (1 - t) * t * p.peakY + t * t * target[1];
        child.position.y = arcY;
        child.rotation.y += 0.14;
        child.rotation.x += 0.08;
        const scale = t > 0.8 ? (1 - t) * 5 : Math.min(1, t * 4);
        child.scale.setScalar(Math.max(0.01, scale));
      });
    }

    if (ringRef.current) {
      const rt = Math.max(0, Math.min(1, (elapsed - 0.35) / 0.8));
      ringRef.current.visible = rt > 0 && rt < 1;
      const s = 0.5 + rt * 2.4;
      ringRef.current.scale.set(s, s, 1);
      const mat = ringRef.current.material as THREE.MeshStandardMaterial;
      mat.opacity = (1 - rt) * 0.85;
    }
  });

  return (
    <group>
      <group ref={groupRef}>
        {particles.map((_, i) => (
          <mesh key={i} castShadow>
            {burst.isSavings ? (
              <cylinderGeometry args={[0.13, 0.13, 0.04, 16]} />
            ) : (
              <octahedronGeometry args={[0.12, 0]} />
            )}
            <meshStandardMaterial
              color={burst.isSavings ? '#facc15' : burst.color}
              emissive={burst.isSavings ? '#f59e0b' : burst.color}
              emissiveIntensity={0.65}
              metalness={burst.isSavings ? 0.8 : 0.2}
              roughness={0.2}
            />
          </mesh>
        ))}
      </group>

      {/* Expanding Shockwave Ring on the ground */}
      <mesh
        ref={ringRef}
        position={[target[0], 0.06, target[2]]}
        rotation={[-Math.PI / 2, 0, 0]}
        visible={false}
      >
        <ringGeometry args={[0.75, 0.95, 32]} />
        <meshStandardMaterial
          color={burst.isSavings ? '#facc15' : burst.color}
          emissive={burst.isSavings ? '#f59e0b' : burst.color}
          emissiveIntensity={0.9}
          transparent
          opacity={0.8}
        />
      </mesh>
    </group>
  );
}
