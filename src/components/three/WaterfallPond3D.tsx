import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/**
 * Natural rocky spring pond + curved cascading waterfall with bottom mist clouds
 */
export function WaterfallPond3D() {
  const dropletsRef = useRef<THREE.Group>(null);
  const mistRef = useRef<THREE.Group>(null);

  const droplets = useMemo(
    () =>
      Array.from({ length: 16 }).map((_, i) => ({
        z: (Math.random() - 0.5) * 0.72,
        phase: i / 16,
        speed: 0.7 + Math.random() * 0.35,
        size: 0.055 + Math.random() * 0.045,
      })),
    []
  );

  const bottomClouds = useMemo(
    () =>
      Array.from({ length: 8 }).map((_, i) => ({
        z: (i - 3.5) * 0.16,
        xOff: (Math.random() - 0.5) * 0.2,
        phase: i * 0.13,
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
        // Parabolic curve out from the cliff edge as water falls
        const outX = 4.82 + Math.sin(p * Math.PI * 0.5) * 0.24;
        child.position.set(outX, 0.02 - p * 2.45, 1.05 + d.z);
        const s = (d.size / 0.08) * (1 - p * 0.4);
        child.scale.setScalar(Math.max(0.1, s));
      });
    }

    if (mistRef.current) {
      mistRef.current.children.forEach((child, idx) => {
        const m = bottomClouds[idx];
        if (!m) return;
        const p = (t * 0.55 + m.phase) % 1;
        child.position.set(
          5.02 + m.xOff + Math.sin(t * 1.5 + idx) * 0.08,
          -2.45 + p * 0.65,
          1.05 + m.z
        );
        const s = 0.6 + Math.sin(p * Math.PI) * 1.1;
        child.scale.setScalar(s);
      });
    }
  });

  return (
    <group>
      {/* Organic Lagoon (overlapping rounded water pools — no square corners!) */}
      <mesh position={[4.15, 0.015, 1.05]} receiveShadow>
        <cylinderGeometry args={[0.72, 0.72, 0.04, 28]} />
        <meshStandardMaterial
          color="#22d3ee"
          emissive="#06b6d4"
          emissiveIntensity={0.25}
          roughness={0.12}
          metalness={0.25}
        />
      </mesh>
      <mesh position={[4.55, 0.015, 1.05]} receiveShadow>
        <cylinderGeometry args={[0.48, 0.48, 0.04, 24]} />
        <meshStandardMaterial
          color="#38bdf8"
          emissive="#0ea5e9"
          emissiveIntensity={0.25}
          roughness={0.12}
          metalness={0.25}
        />
      </mesh>

      {/* Natural Rocky Spring Boulders framing the lagoon */}
      {[
        { pos: [3.48, 0.16, 0.85] as [number, number, number], s: [0.34, 0.28, 0.34] as [number, number, number], c: '#94a3b8' },
        { pos: [3.62, 0.12, 1.48] as [number, number, number], s: [0.28, 0.2, 0.26] as [number, number, number], c: '#cbd5e1' },
        { pos: [3.95, 0.1, 0.38] as [number, number, number], s: [0.26, 0.18, 0.24] as [number, number, number], c: '#94a3b8' },
        { pos: [4.45, 0.12, 0.48] as [number, number, number], s: [0.24, 0.2, 0.22] as [number, number, number], c: '#cbd5e1' },
        { pos: [4.38, 0.14, 1.68] as [number, number, number], s: [0.28, 0.22, 0.26] as [number, number, number], c: '#94a3b8' },
        // Small mossy rock mound at the spring head
        { pos: [3.42, 0.32, 1.12] as [number, number, number], s: [0.26, 0.24, 0.28] as [number, number, number], c: '#64748b' },
      ].map((rock, idx) => (
        <mesh key={idx} position={rock.pos} scale={rock.s} castShadow receiveShadow>
          <dodecahedronGeometry args={[1, 1]} />
          <meshStandardMaterial color={rock.c} roughness={0.85} />
        </mesh>
      ))}

      {/* Curved Waterfall Crest Lip at the Island Rim */}
      <mesh position={[4.8, -0.02, 1.05]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.1, 0.1, 0.82, 16]} />
        <meshStandardMaterial color="#e0f2fe" roughness={0.25} />
      </mesh>

      {/* Tapered Translucent Waterfall Stream (curves out gently & narrows into mist) */}
      <mesh position={[4.92, -1.2, 1.05]} rotation={[0, 0, 0.08]}>
        <cylinderGeometry args={[0.38, 0.16, 2.35, 16, 1, false, -Math.PI / 2, Math.PI]} />
        <meshStandardMaterial
          color="#38bdf8"
          emissive="#0ea5e9"
          emissiveIntensity={0.3}
          roughness={0.15}
          transparent
          opacity={0.78}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Animated Falling White Water Foam Droplets */}
      <group ref={dropletsRef}>
        {droplets.map((_, idx) => (
          <mesh key={idx}>
            <sphereGeometry args={[0.075, 10, 10]} />
            <meshStandardMaterial color="#ffffff" emissive="#bae6fd" emissiveIntensity={0.45} />
          </mesh>
        ))}
      </group>

      {/* Fluffy White Mist Clouds at the bottom so the waterfall dissolves naturally */}
      <group ref={mistRef}>
        {bottomClouds.map((_, idx) => (
          <mesh key={idx}>
            <sphereGeometry args={[0.2, 12, 12]} />
            <meshStandardMaterial color="#ffffff" transparent opacity={0.65} roughness={1} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
