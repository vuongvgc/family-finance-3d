import { Suspense, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Float, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { GlbModel } from './GlbModel';
import type { TimeOfDay } from './SceneLighting';
import { PARTICLE_SCALE } from '../../lib/devicePerf';
import { playWhooshSound } from '../../lib/soundEffects';

const RAIN_GEO = new THREE.CylinderGeometry(0.015, 0.015, 0.28, 5);
const RAIN_MAT = new THREE.MeshBasicMaterial({ color: '#93c5fd', transparent: true, opacity: 0.65 });
const RAIN_DUMMY = new THREE.Object3D();
const LAMP_BULB_GEO = new THREE.SphereGeometry(0.085, 8, 8);
const LAMP_HALO_GEO = new THREE.SphereGeometry(0.24, 10, 10);
const LAMP_BULB_MAT = new THREE.MeshBasicMaterial({ color: '#fef08a' });
const LAMP_HALO_MAT = new THREE.MeshBasicMaterial({
  color: '#fde047',
  transparent: true,
  opacity: 0.28,
  depthWrite: false,
});

interface IslandVillageProps {
  timeOfDay: TimeOfDay;
  budgetRatio: number; // totalSpent / monthlyBudget
  savingsRatio: number; // 0..1+
}

/** Colorful 3D Hot Air Balloon — tap to fire the burner & soar higher! */
function SavingsHotAirBalloon({ savingsRatio }: { savingsRatio: number }) {
  const ref = useRef<THREE.Group>(null);
  const flameRef = useRef<THREE.Mesh>(null);
  const boostUntil = useRef(0);
  const clamped = Math.min(1.5, Math.max(0, savingsRatio));
  const targetY = 3.0 + clamped * 1.4;

  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.getElapsedTime();
    const isBoosting = t < boostUntil.current;
    const desiredY = targetY + (isBoosting ? 1.05 : 0) + Math.sin(t * 1.1) * 0.2;
    ref.current.position.y = THREE.MathUtils.lerp(
      ref.current.position.y,
      desiredY,
      isBoosting ? 0.12 : 0.05
    );
    ref.current.rotation.y = Math.sin(t * 0.4) * 0.25;

    if (flameRef.current) {
      const targetFlame = isBoosting ? 2.1 + Math.sin(t * 32) * 0.3 : 1;
      flameRef.current.scale.setScalar(
        THREE.MathUtils.lerp(flameRef.current.scale.x, targetFlame, 0.2)
      );
    }
  });

  return (
    <group
      ref={ref}
      position={[-5.0, targetY, -3.2]}
      scale={0.9}
      onClick={(e) => {
        e.stopPropagation();
        boostUntil.current = performance.now() / 1000 + 1.8;
        playWhooshSound();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto';
      }}
    >
      <mesh position={[0, 0.85, 0]} castShadow scale={[1, 1.16, 1]}>
        <sphereGeometry args={[0.7, 20, 16]} />
        <meshStandardMaterial color="#f43f5e" roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.85, 0]} scale={[1.02, 0.34, 1.02]}>
        <sphereGeometry args={[0.7, 20, 12]} />
        <meshStandardMaterial color="#facc15" roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.22, 0]} castShadow>
        <cylinderGeometry args={[0.4, 0.2, 0.34, 16]} />
        <meshStandardMaterial color="#38bdf8" roughness={0.35} />
      </mesh>
      <mesh ref={flameRef} position={[0, -0.02, 0]}>
        <sphereGeometry args={[0.09, 10, 10]} />
        <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.6} />
      </mesh>
      <RoundedBox args={[0.32, 0.25, 0.32]} radius={0.04} position={[0, -0.36, 0]} castShadow>
        <meshStandardMaterial color="#b45309" roughness={0.85} />
      </RoundedBox>
    </group>
  );
}

/** Soft Pastel 3D Rainbow arching behind the island when spending is healthy (< 80% budget) */
function BudgetRainbow3D() {
  const bands = [
    { r: 5.2, color: '#fb7185' },
    { r: 5.02, color: '#fb923c' },
    { r: 4.84, color: '#facc15' },
    { r: 4.66, color: '#4ade80' },
    { r: 4.48, color: '#38bdf8' },
  ];

  return (
    <Float speed={0.6} floatIntensity={0.06} rotationIntensity={0}>
      <group position={[0, -0.3, -5.2]}>
        {bands.map((b) => (
          <mesh key={b.r}>
            <torusGeometry args={[b.r, 0.085, 10, 48, Math.PI]} />
            <meshStandardMaterial
              color={b.color}
              emissive={b.color}
              emissiveIntensity={0.2}
              transparent
              opacity={0.5}
              roughness={0.5}
            />
          </mesh>
        ))}
      </group>
    </Float>
  );
}

/** Gentle 3D Raindrops rendered in 1 single InstancedMesh draw call! */
function OverBudgetRain3D() {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const drops = useMemo(() => {
    const count = Math.max(16, Math.round(32 * PARTICLE_SCALE));
    return Array.from({ length: count }).map(() => ({
      x: (Math.random() - 0.5) * 9,
      z: (Math.random() - 0.5) * 7.5,
      phase: Math.random(),
      speed: 1.4 + Math.random() * 0.6,
    }));
  }, []);

  useFrame(({ clock }) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const t = clock.getElapsedTime();
    for (let idx = 0; idx < drops.length; idx++) {
      const d = drops[idx];
      const p = (t * d.speed + d.phase) % 1;
      RAIN_DUMMY.position.set(d.x, 4.8 - p * 4.7, d.z);
      RAIN_DUMMY.updateMatrix();
      mesh.setMatrixAt(idx, RAIN_DUMMY.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh ref={meshRef} args={[RAIN_GEO, RAIN_MAT, drops.length]} frustumCulled={false} />;
}

/** Real Kenney Streetlamp with zero-shader-cost emissive halo at Sunset & Night */
function StreetLamp({
  position,
  rotation = [0, 0, 0],
  isLit,
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  isLit: boolean;
}) {
  return (
    <group position={position} rotation={rotation}>
      <Suspense fallback={null}>
        <GlbModel url="/models/city-roads/light-curved.glb" targetSize={1.55} />
      </Suspense>
      {isLit && (
        <>
          <mesh position={[0.22, 1.4, 0]} geometry={LAMP_BULB_GEO} material={LAMP_BULB_MAT} />
          <mesh position={[0.22, 1.38, 0]} geometry={LAMP_HALO_GEO} material={LAMP_HALO_MAT} />
        </>
      )}
    </group>
  );
}

export function IslandVillageProps({
  timeOfDay,
  budgetRatio,
  savingsRatio,
}: IslandVillageProps) {
  const isLit = timeOfDay === 'night' || timeOfDay === 'sunset';
  const showRainbow = timeOfDay === 'day' && budgetRatio < 0.8;
  const showRain = budgetRatio >= 1;

  return (
    <group>
      {/* Real Kenney Wooden Fences & Windmill */}
      <Suspense fallback={null}>
        <GlbModel url="/models/city-suburban/fence.glb" position={[-2.1, 0, -3.55]} targetSize={1.35} />
        <GlbModel url="/models/city-suburban/fence.glb" position={[0.6, 0, -3.55]} targetSize={1.35} />
        <GlbModel
          url="/models/fantasy-town/windmill.glb"
          position={[3.9, 0, -2.75]}
          rotation={[0, -0.55, 0]}
          targetSize={2.35}
        />
      </Suspense>

      {/* Real Kenney Curved Streetlamps */}
      <StreetLamp position={[-1.35, 0, 1.95]} rotation={[0, 0.3, 0]} isLit={isLit} />
      <StreetLamp position={[3.35, 0, 2.7]} rotation={[0, Math.PI, 0]} isLit={isLit} />

      {/* Hot Air Balloon rising with Family Savings */}
      <SavingsHotAirBalloon savingsRatio={savingsRatio} />

      {/* Healthy Budget Rainbow OR Over-Budget Rain */}
      {showRainbow && <BudgetRainbow3D />}
      {showRain && <OverBudgetRain3D />}
    </group>
  );
}
