import { useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';

/**
 * Adorable 3D Corgi-style Family Puppy trotting happily around the island courtyard.
 * Tapping the puppy makes it hop joyfully and emit floating pink hearts!
 */
export function CutePet3D() {
  const petRef = useRef<THREE.Group>(null);
  const tailRef = useRef<THREE.Mesh>(null);
  const heartsRef = useRef<THREE.Group>(null);
  const [happyUntil, setHappyUntil] = useState(0);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const isHappy = t < happyUntil;

    if (petRef.current) {
      // Gentle trotting loop around the front garden courtyard
      const angle = t * 0.42;
      const cx = -0.7;
      const cz = 0.75;
      const rx = 1.45;
      const rz = 0.95;

      const x = cx + Math.cos(angle) * rx;
      const z = cz + Math.sin(angle) * rz;
      const hop = isHappy
        ? Math.abs(Math.sin(t * 14)) * 0.36
        : Math.abs(Math.sin(t * 7)) * 0.05;

      petRef.current.position.set(x, 0.05 + hop, z);

      // Face walking direction
      const dx = -Math.sin(angle) * rx;
      const dz = Math.cos(angle) * rz;
      petRef.current.rotation.y = Math.atan2(dx, dz);
    }

    if (tailRef.current) {
      tailRef.current.rotation.z = Math.sin(t * (isHappy ? 22 : 10)) * 0.55;
    }

    if (heartsRef.current && petRef.current) {
      heartsRef.current.visible = isHappy;
      if (isHappy) {
        const progress = 1 - (happyUntil - t) / 1.6;
        heartsRef.current.position.copy(petRef.current.position);
        heartsRef.current.children.forEach((child, idx) => {
          const a = (idx / 5) * Math.PI * 2 + progress * 2;
          child.position.set(
            Math.cos(a) * (0.22 + progress * 0.35),
            0.65 + progress * 1.15 + (idx % 2) * 0.15,
            Math.sin(a) * (0.22 + progress * 0.35)
          );
          const s = Math.sin(Math.min(1, progress) * Math.PI) * 0.9;
          child.scale.setScalar(Math.max(0.01, s));
        });
      }
    }
  });

  return (
    <group>
      <group
        ref={petRef}
        scale={0.78}
        onClick={(e) => {
          e.stopPropagation();
          setHappyUntil(performance.now() / 1000 + 1.6);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      >
        {/* Body */}
        <RoundedBox args={[0.32, 0.24, 0.52]} radius={0.09} position={[0, 0.22, 0]} castShadow>
          <meshStandardMaterial color="#f59e0b" roughness={0.65} />
        </RoundedBox>
        {/* Cream belly/chest */}
        <RoundedBox args={[0.26, 0.16, 0.22]} radius={0.06} position={[0, 0.19, 0.18]}>
          <meshStandardMaterial color="#fef3c7" roughness={0.7} />
        </RoundedBox>

        {/* Head */}
        <RoundedBox args={[0.3, 0.26, 0.28]} radius={0.09} position={[0, 0.38, 0.26]} castShadow>
          <meshStandardMaterial color="#f59e0b" roughness={0.65} />
        </RoundedBox>
        {/* Snout */}
        <RoundedBox args={[0.14, 0.1, 0.12]} radius={0.04} position={[0, 0.34, 0.42]}>
          <meshStandardMaterial color="#fef3c7" roughness={0.65} />
        </RoundedBox>
        {/* Nose */}
        <mesh position={[0, 0.36, 0.48]}>
          <sphereGeometry args={[0.032, 10, 10]} />
          <meshStandardMaterial color="#0f172a" roughness={0.2} />
        </mesh>
        {/* Eyes */}
        <mesh position={[-0.08, 0.42, 0.4]}>
          <sphereGeometry args={[0.028, 10, 10]} />
          <meshStandardMaterial color="#0f172a" roughness={0.2} />
        </mesh>
        <mesh position={[0.08, 0.42, 0.4]}>
          <sphereGeometry args={[0.028, 10, 10]} />
          <meshStandardMaterial color="#0f172a" roughness={0.2} />
        </mesh>
        {/* Pointy Corgi Ears */}
        <mesh position={[-0.1, 0.56, 0.24]} rotation={[0, 0, 0.2]} castShadow>
          <coneGeometry args={[0.065, 0.14, 4]} />
          <meshStandardMaterial color="#d97706" roughness={0.7} />
        </mesh>
        <mesh position={[0.1, 0.56, 0.24]} rotation={[0, 0, -0.2]} castShadow>
          <coneGeometry args={[0.065, 0.14, 4]} />
          <meshStandardMaterial color="#d97706" roughness={0.7} />
        </mesh>
        {/* Red Collar */}
        <mesh position={[0, 0.3, 0.22]} rotation={[Math.PI / 2.4, 0, 0]}>
          <torusGeometry args={[0.12, 0.022, 8, 16]} />
          <meshStandardMaterial color="#ef4444" roughness={0.4} />
        </mesh>

        {/* Wagging Tail */}
        <mesh ref={tailRef} position={[0, 0.32, -0.28]} rotation={[-0.6, 0, 0]} castShadow>
          <capsuleGeometry args={[0.04, 0.14, 6, 10]} />
          <meshStandardMaterial color="#fef3c7" roughness={0.65} />
        </mesh>

        {/* 4 Little Paws */}
        {[
          [-0.1, 0.07, 0.16],
          [0.1, 0.07, 0.16],
          [-0.1, 0.07, -0.16],
          [0.1, 0.07, -0.16],
        ].map(([x, y, z], idx) => (
          <mesh key={idx} position={[x, y, z]} castShadow>
            <cylinderGeometry args={[0.042, 0.042, 0.14, 10]} />
            <meshStandardMaterial color="#fef3c7" roughness={0.7} />
          </mesh>
        ))}
      </group>

      {/* Joyful Pink Hearts when tapped */}
      <group ref={heartsRef} visible={false}>
        {Array.from({ length: 5 }).map((_, idx) => (
          <mesh key={idx}>
            <dodecahedronGeometry args={[0.09, 0]} />
            <meshStandardMaterial
              color="#f43f5e"
              emissive="#fb7185"
              emissiveIntensity={0.65}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}
