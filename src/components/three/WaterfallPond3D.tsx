import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';

/**
 * Animated turquoise pond + cascading waterfall pouring off the right rim of the island
 */
export function WaterfallPond3D() {
  const dropletsRef = useRef<THREE.Group>(null);
  const mistRef = useRef<THREE.Group>(null);

  const droplets = useMemo(
    () =>
      Array.from({ length: 14 }).map((_, i) => ({
        z: (Math.random() - 0.5) * 0.9,
        phase: i / 14,
        speed: 0.75 + Math.random() * 0.35,
        size: 0.06 + Math.random() * 0.05,
      })),
    []
  );

  const mistPuffs = useMemo(
    () =>
      Array.from({ length: 6 }).map((_, i) => ({
        z: (i - 2.5) * 0.18,
        phase: i * 0.17,
      })),
    []
  );

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();

    if (dropletsRef.current) {
      dropletsRef.current.children.forEach((child, idx) => {
        const d = droplets[idx];
        if (!d) return;
        const p = (t * d.speed + d.phase) % 1;
        child.position.set(4.88 + p * 0.14, -p * 3.1, 0.75 + d.z);
        const s = d.size * (1 - p * 0.5);
        child.scale.setScalar(s / 0.08);
      });
    }

    if (mistRef.current) {
      mistRef.current.children.forEach((child, idx) => {
        const m = mistPuffs[idx];
        if (!m) return;
        const p = (t * 0.65 + m.phase) % 1;
        child.position.set(4.9 + Math.sin(t * 2 + idx) * 0.06, -0.15 + p * 0.5, 0.75 + m.z);
        const s = 0.5 + Math.sin(p * Math.PI) * 0.9;
        child.scale.setScalar(s);
      });
    }
  });

  return (
    <group>
      {/* Shimmering Pond on the right edge of the island */}
      <RoundedBox args={[1.35, 0.06, 1.3]} radius={0.03} position={[4.12, 0.015, 0.75]} receiveShadow>
        <meshStandardMaterial
          color="#22d3ee"
          emissive="#06b6d4"
          emissiveIntensity={0.25}
          roughness={0.12}
          metalness={0.25}
        />
      </RoundedBox>

      {/* River Pebbles bordering the pond */}
      {[
        [3.48, 0.08, 0.3],
        [3.52, 0.09, 1.25],
        [4.1, 0.07, 0.08],
        [4.25, 0.08, 1.42],
      ].map(([x, y, z], idx) => (
        <mesh key={idx} position={[x, y, z]} castShadow scale={[1.2, 0.7, 1]}>
          <dodecahedronGeometry args={[0.14, 1]} />
          <meshStandardMaterial color="#94a3b8" roughness={0.85} />
        </mesh>
      ))}

      {/* Cascading Waterfall Ribbon over the island edge */}
      <RoundedBox args={[0.14, 3.1, 1.05]} radius={0.05} position={[4.85, -1.52, 0.75]}>
        <meshStandardMaterial
          color="#38bdf8"
          emissive="#0ea5e9"
          emissiveIntensity={0.3}
          roughness={0.15}
          transparent
          opacity={0.82}
        />
      </RoundedBox>

      {/* White Foam Crest at the top of the waterfall */}
      <RoundedBox args={[0.2, 0.1, 1.08]} radius={0.04} position={[4.82, 0.02, 0.75]}>
        <meshStandardMaterial color="#f0f9ff" roughness={0.4} />
      </RoundedBox>

      {/* Animated Falling Water Droplets */}
      <group ref={dropletsRef}>
        {droplets.map((_, idx) => (
          <mesh key={idx}>
            <sphereGeometry args={[0.08, 10, 10]} />
            <meshStandardMaterial color="#e0f2fe" emissive="#bae6fd" emissiveIntensity={0.4} />
          </mesh>
        ))}
      </group>

      {/* Rising Soft Mist Puffs */}
      <group ref={mistRef}>
        {mistPuffs.map((_, idx) => (
          <mesh key={idx}>
            <sphereGeometry args={[0.12, 10, 10]} />
            <meshStandardMaterial color="#ffffff" transparent opacity={0.45} roughness={1} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
