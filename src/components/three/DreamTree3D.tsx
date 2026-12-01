import { useLayoutEffect, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { IS_MOBILE_DEVICE } from '../../lib/devicePerf';
import { playSparkleSound } from '../../lib/soundEffects';
import type { DreamGoal } from '../../types/finance';

const FRUIT_GEO = new THREE.SphereGeometry(0.085, 8, 8);
const GOLD_FRUIT_MAT = new THREE.MeshStandardMaterial({
  color: '#facc15',
  emissive: '#f59e0b',
  emissiveIntensity: 0.45,
  metalness: 0.75,
  roughness: 0.2,
});
const BLOSSOM_MAT = new THREE.MeshStandardMaterial({
  color: '#f472b6',
  emissive: '#ec4899',
  emissiveIntensity: 0.25,
  roughness: 0.5,
});
const FRUIT_DUMMY = new THREE.Object3D();

const CANOPY_OFFSETS: [number, number, number][] = [
  [0.42, 1.38, 0.24],
  [-0.38, 1.45, 0.28],
  [0.22, 1.72, -0.22],
  [-0.28, 1.65, -0.26],
  [0.04, 1.88, 0.16],
  [0.46, 1.24, -0.18],
  [-0.44, 1.22, -0.05],
  [0.0, 1.42, 0.44],
];

interface DreamTree3DProps {
  position: [number, number, number];
  totalSavings: number;
  dreamGoal: DreamGoal;
  onOpenGoal: () => void;
}

/**
 * Interactive 3D Family Dream Tree (Cây Tài Lộc) that evolves through 4 stages
 * as cumulative family savings grow toward the family's Dream Goal!
 * Replaces a decorative back-garden tree so the island stays clutter-free.
 */
export function DreamTree3D({
  position,
  totalSavings,
  dreamGoal,
  onOpenGoal,
}: DreamTree3DProps) {
  const groupRef = useRef<THREE.Group>(null);
  const fruitsRef = useRef<THREE.InstancedMesh>(null);
  const [hovered, setHovered] = useState(false);
  const bounceUntil = useRef(0);

  const ratio = Math.min(1, Math.max(0, totalSavings / Math.max(1, dreamGoal.target)));
  const pct = Math.round(ratio * 100);
  // Stage: 0 = sprout (<25%), 1 = sapling (25-69%), 2 = blooming (70-99%), 3 = golden harvest (100%)
  const stage = ratio >= 1 ? 3 : ratio >= 0.7 ? 2 : ratio >= 0.25 ? 1 : 0;
  const itemCount = stage === 3 ? 8 : stage === 2 ? 6 : 0;

  useLayoutEffect(() => {
    const mesh = fruitsRef.current;
    if (!mesh || itemCount === 0) return;
    for (let i = 0; i < itemCount; i++) {
      const [x, y, z] = CANOPY_OFFSETS[i];
      FRUIT_DUMMY.position.set(x, y, z);
      FRUIT_DUMMY.scale.setScalar(stage === 3 ? 1.05 : 0.85);
      FRUIT_DUMMY.updateMatrix();
      mesh.setMatrixAt(i, FRUIT_DUMMY.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [stage, itemCount]);

  useFrame(({ clock }) => {
    const g = groupRef.current;
    if (!g) return;
    const t = clock.getElapsedTime();
    const isBouncing = t < bounceUntil.current;
    const targetScale = hovered ? 1.08 : 1;

    if (!isBouncing && !hovered && Math.abs(g.scale.x - 1) < 0.001 && Math.abs(g.position.y) < 0.001) {
      return;
    }

    const nextS = THREE.MathUtils.lerp(g.scale.x, targetScale, 0.14);
    g.scale.setScalar(nextS);
    g.position.y = isBouncing
      ? Math.abs(Math.sin(t * 14)) * 0.14
      : THREE.MathUtils.lerp(g.position.y, 0, 0.14);
  });

  return (
    <group
      position={position}
      onClick={(e) => {
        e.stopPropagation();
        bounceUntil.current = performance.now() / 1000 + 0.65;
        playSparkleSound();
        onOpenGoal();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
    >
      <group ref={groupRef}>
        {/* Terracotta Planter Pot */}
        <mesh position={[0, 0.16, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.32, 0.24, 0.32, 12]} />
          <meshStandardMaterial color="#d97706" roughness={0.75} />
        </mesh>
        <mesh position={[0, 0.31, 0]}>
          <cylinderGeometry args={[0.28, 0.28, 0.04, 12]} />
          <meshStandardMaterial color="#78350f" roughness={0.95} />
        </mesh>

        {/* Golden Halo Ring when 100% achieved */}
        {stage === 3 && (
          <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.42, 0.56, 20]} />
            <meshBasicMaterial color="#facc15" transparent opacity={0.75} />
          </mesh>
        )}

        {/* Stage 0: Sprout (< 25%) */}
        {stage === 0 && (
          <group position={[0, 0.32, 0]}>
            <mesh position={[0, 0.2, 0]}>
              <cylinderGeometry args={[0.03, 0.045, 0.4, 8]} />
              <meshStandardMaterial color="#22c55e" roughness={0.7} />
            </mesh>
            <mesh position={[0.14, 0.36, 0]} rotation={[0, 0, -0.65]} scale={[1.4, 0.5, 0.8]}>
              <sphereGeometry args={[0.14, 10, 10]} />
              <meshStandardMaterial color="#4ade80" roughness={0.6} />
            </mesh>
            <mesh position={[-0.14, 0.32, 0]} rotation={[0, 0, 0.65]} scale={[1.3, 0.5, 0.8]}>
              <sphereGeometry args={[0.12, 10, 10]} />
              <meshStandardMaterial color="#22c55e" roughness={0.6} />
            </mesh>
          </group>
        )}

        {/* Stage 1, 2, 3: Growing Tree Trunk & Lush Canopy */}
        {stage >= 1 && (
          <>
            <mesh position={[0, 0.72, 0]} castShadow>
              <cylinderGeometry args={[0.08, 0.14, 0.92, 10]} />
              <meshStandardMaterial color="#78350f" roughness={0.9} />
            </mesh>
            <mesh position={[0, 1.38, 0]} castShadow>
              <dodecahedronGeometry args={[stage === 1 ? 0.48 : 0.58, 1]} />
              <meshStandardMaterial
                color={stage === 3 ? '#16a34a' : '#22c55e'}
                roughness={0.7}
              />
            </mesh>
            <mesh position={[0.26, 1.62, 0.14]}>
              <dodecahedronGeometry args={[stage === 1 ? 0.3 : 0.38, 1]} />
              <meshStandardMaterial color="#4ade80" roughness={0.7} />
            </mesh>
            <mesh position={[-0.24, 1.56, -0.14]}>
              <dodecahedronGeometry args={[stage === 1 ? 0.28 : 0.35, 1]} />
              <meshStandardMaterial color="#15803d" roughness={0.75} />
            </mesh>
          </>
        )}

        {/* Stage 2 (Blossoms) or Stage 3 (Golden Fruits) in 1 InstancedMesh draw call! */}
        {itemCount > 0 && (
          <instancedMesh
            key={`${stage}-${itemCount}`}
            ref={fruitsRef}
            args={[FRUIT_GEO, stage === 3 ? GOLD_FRUIT_MAT : BLOSSOM_MAT, itemCount]}
          />
        )}
      </group>

      {/* Desktop-only hover tooltip so Mobile 390px stays 100% clutter-free! */}
      {!IS_MOBILE_DEVICE && hovered && (
        <Html position={[0, stage === 0 ? 1.15 : 2.35, 0]} center zIndexRange={[15, 0]}>
          <div className="pointer-events-none px-2.5 py-1 rounded-full bg-emerald-900/95 text-white text-[11px] font-extrabold shadow-lg whitespace-nowrap will-change-transform">
            🌱 {dreamGoal.title}: {pct}%
          </div>
        </Html>
      )}
    </group>
  );
}
