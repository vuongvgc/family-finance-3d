import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/**
 * Rising soft white steam wisps for hotpots, pho bowls, and coffee cups!
 */
export function SteamWisps3D({
  position,
  ecoMode = false,
  scale = 1,
}: {
  position: [number, number, number];
  ecoMode?: boolean;
  scale?: number;
}) {
  const ref = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (ecoMode || !ref.current) return;
    const t = clock.getElapsedTime();
    ref.current.children.forEach((child, idx) => {
      const phase = (t * 0.65 + idx * 0.33) % 1;
      child.position.y = phase * 0.55;
      child.position.x = Math.sin(t * 2 + idx * 2.1) * 0.045;
      const s = (0.45 + phase * 0.7) * Math.sin(phase * Math.PI);
      child.scale.setScalar(Math.max(0.01, s));
    });
  });

  return (
    <group ref={ref} position={position} scale={scale}>
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[0, i * 0.15, 0]}>
          <sphereGeometry args={[0.065, 8, 8]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.48} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Twinkling golden diamond sparkles around the Gold Bars & Vault!
 */
export function GoldSparkles3D({
  position,
  ecoMode = false,
}: {
  position: [number, number, number];
  ecoMode?: boolean;
}) {
  const ref = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (ecoMode || !ref.current) return;
    const t = clock.getElapsedTime();
    ref.current.children.forEach((star, idx) => {
      const a = t * 0.9 + idx * ((Math.PI * 2) / 4);
      star.position.set(
        Math.cos(a) * 0.45,
        0.15 + Math.sin(t * 2.5 + idx) * 0.14,
        Math.sin(a) * 0.35
      );
      star.rotation.y = t * 2.5 + idx;
      const pulse = 0.55 + Math.sin(t * 5 + idx * 1.7) * 0.45;
      star.scale.setScalar(Math.max(0.1, pulse));
    });
  });

  return (
    <group ref={ref} position={position}>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i}>
          <octahedronGeometry args={[0.055, 0]} />
          <meshBasicMaterial color="#fef08a" />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Gentle animated movie-screen color glow for the Mini Cinema in DailyRoom3D
 */
export function CinemaScreenGlow3D({
  position,
  size = [1.22, 0.7, 0.03],
  ecoMode = false,
}: {
  position: [number, number, number];
  size?: [number, number, number];
  ecoMode?: boolean;
}) {
  const matRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame(({ clock }) => {
    if (ecoMode || !matRef.current) return;
    const t = clock.getElapsedTime();
    const hue = (0.72 + Math.sin(t * 0.45) * 0.14 + 1) % 1;
    matRef.current.emissive.setHSL(hue, 0.75, 0.52);
    matRef.current.emissiveIntensity = 0.5 + Math.sin(t * 2.2) * 0.12;
  });

  return (
    <mesh position={position}>
      <boxGeometry args={size} />
      <meshStandardMaterial ref={matRef} color="#a855f7" emissive="#8b5cf6" emissiveIntensity={0.55} />
    </mesh>
  );
}

/**
 * Shimmering water surface for the Resort Pool in TravelRoom3D
 */
export function PoolShimmer3D({
  position,
  size = [1.25, 0.08, 0.62],
  ecoMode = false,
}: {
  position: [number, number, number];
  size?: [number, number, number];
  ecoMode?: boolean;
}) {
  const matRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame(({ clock }) => {
    if (ecoMode || !matRef.current) return;
    const t = clock.getElapsedTime();
    matRef.current.emissiveIntensity = 0.38 + Math.sin(t * 2.6) * 0.14;
  });

  return (
    <mesh position={position}>
      <boxGeometry args={size} />
      <meshStandardMaterial
        ref={matRef}
        color="#06b6d4"
        emissive="#22d3ee"
        emissiveIntensity={0.45}
        roughness={0.12}
        metalness={0.15}
      />
    </mesh>
  );
}
