import { Suspense, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Float, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { GlbModel } from './GlbModel';
import type { TimeOfDay } from './SceneLighting';

interface IslandVillageProps {
  timeOfDay: TimeOfDay;
  budgetRatio: number; // totalSpent / monthlyBudget
  savingsRatio: number; // 0..1
}

/** Colorful 3D Hot Air Balloon that rises higher as monthly savings grow! */
function SavingsHotAirBalloon({ savingsRatio }: { savingsRatio: number }) {
  const ref = useRef<THREE.Group>(null);
  const clamped = Math.min(1, Math.max(0, savingsRatio));
  const targetY = 2.9 + clamped * 1.9;

  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.getElapsedTime();
    ref.current.position.y = THREE.MathUtils.lerp(
      ref.current.position.y,
      targetY + Math.sin(t * 1.1) * 0.22,
      0.05
    );
    ref.current.rotation.y = Math.sin(t * 0.4) * 0.25;
  });

  return (
    <group ref={ref} position={[-4.9, targetY, -3.2]} scale={0.9}>
      {/* Multi-band Balloon Envelope */}
      <mesh position={[0, 0.85, 0]} castShadow scale={[1, 1.18, 1]}>
        <sphereGeometry args={[0.72, 20, 16]} />
        <meshStandardMaterial color="#f43f5e" roughness={0.35} />
      </mesh>
      {/* Middle Golden Stripe */}
      <mesh position={[0, 0.85, 0]} scale={[1.02, 0.36, 1.02]}>
        <sphereGeometry args={[0.72, 20, 12]} />
        <meshStandardMaterial color="#facc15" roughness={0.35} />
      </mesh>
      {/* Lower Sky Blue Collar */}
      <mesh position={[0, 0.22, 0]} castShadow>
        <cylinderGeometry args={[0.42, 0.22, 0.36, 16]} />
        <meshStandardMaterial color="#38bdf8" roughness={0.35} />
      </mesh>
      {/* Glowing Burner Flame */}
      <mesh position={[0, -0.02, 0]}>
        <sphereGeometry args={[0.09, 10, 10]} />
        <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.2} />
      </mesh>
      {/* Ropes */}
      {[
        [-0.14, -0.18, -0.14],
        [0.14, -0.18, -0.14],
        [-0.14, -0.18, 0.14],
        [0.14, -0.18, 0.14],
      ].map(([x, y, z], idx) => (
        <mesh key={idx} position={[x, y, z]}>
          <cylinderGeometry args={[0.01, 0.01, 0.34, 6]} />
          <meshStandardMaterial color="#78350f" />
        </mesh>
      ))}
      {/* Wicker Basket */}
      <RoundedBox args={[0.34, 0.26, 0.34]} radius={0.04} position={[0, -0.42, 0]} castShadow>
        <meshStandardMaterial color="#b45309" roughness={0.85} />
      </RoundedBox>
    </group>
  );
}

/** Soft Pastel 3D Rainbow arching behind the island when spending is healthy (< 80% budget) */
function BudgetRainbow3D() {
  const bands = [
    { r: 5.5, color: '#fb7185' },
    { r: 5.3, color: '#fb923c' },
    { r: 5.1, color: '#facc15' },
    { r: 4.9, color: '#4ade80' },
    { r: 4.7, color: '#38bdf8' },
  ];

  return (
    <Float speed={0.6} floatIntensity={0.08} rotationIntensity={0}>
      <group position={[0, -0.4, -5.6]}>
        {bands.map((b) => (
          <mesh key={b.r}>
            <torusGeometry args={[b.r, 0.09, 10, 48, Math.PI]} />
            <meshStandardMaterial
              color={b.color}
              emissive={b.color}
              emissiveIntensity={0.2}
              transparent
              opacity={0.55}
              roughness={0.5}
            />
          </mesh>
        ))}
      </group>
    </Float>
  );
}

/** Gentle 3D Raindrops falling over the island when spending exceeds budget */
function OverBudgetRain3D() {
  const ref = useRef<THREE.Group>(null);
  const drops = useMemo(
    () =>
      Array.from({ length: 36 }).map(() => ({
        x: (Math.random() - 0.5) * 9,
        z: (Math.random() - 0.5) * 7.5,
        phase: Math.random(),
        speed: 1.4 + Math.random() * 0.6,
      })),
    []
  );

  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.getElapsedTime();
    ref.current.children.forEach((child, idx) => {
      const d = drops[idx];
      if (!d) return;
      const p = (t * d.speed + d.phase) % 1;
      child.position.set(d.x, 4.8 - p * 4.7, d.z);
    });
  });

  return (
    <group ref={ref}>
      {drops.map((_, idx) => (
        <mesh key={idx}>
          <cylinderGeometry args={[0.015, 0.015, 0.28, 6]} />
          <meshStandardMaterial color="#93c5fd" transparent opacity={0.65} />
        </mesh>
      ))}
    </group>
  );
}

/** Real Kenney Streetlamp that lights up warmly at Night */
function StreetLamp({
  position,
  rotation = [0, 0, 0],
  isNight,
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  isNight: boolean;
}) {
  return (
    <group position={position} rotation={rotation}>
      <Suspense fallback={null}>
        <GlbModel url="/models/city-roads/light-curved.glb" targetSize={1.55} />
      </Suspense>
      {isNight && (
        <>
          <mesh position={[0.25, 1.42, 0]}>
            <sphereGeometry args={[0.09, 10, 10]} />
            <meshStandardMaterial color="#fef08a" emissive="#fde047" emissiveIntensity={1.6} />
          </mesh>
          <pointLight position={[0.25, 1.35, 0]} intensity={1.5} distance={4.2} color="#fde047" />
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
  const isNight = timeOfDay === 'night';
  const showRainbow = timeOfDay === 'day' && budgetRatio < 0.8;
  const showRain = budgetRatio >= 1;

  return (
    <group>
      {/* Real Kenney Wooden Fences along front-left & back edges */}
      <Suspense fallback={null}>
        <GlbModel
          url="/models/city-suburban/fence.glb"
          position={[-3.95, 0, 3.65]}
          rotation={[0, 0, 0]}
          targetSize={1.15}
        />
        <GlbModel
          url="/models/city-suburban/fence.glb"
          position={[-2.75, 0, 3.65]}
          rotation={[0, 0, 0]}
          targetSize={1.15}
        />
        {/* Real Kenney Fantasy-Town Windmill near the scenic back-right corner */}
        <GlbModel
          url="/models/fantasy-town/windmill.glb"
          position={[3.85, 0, -2.55]}
          rotation={[0, -0.65, 0]}
          targetSize={2.05}
        />
      </Suspense>

      {/* Real Kenney Curved Streetlamps along the garden path */}
      <StreetLamp position={[-1.35, 0, 1.95]} rotation={[0, 0.3, 0]} isNight={isNight} />
      <StreetLamp position={[3.35, 0, 2.7]} rotation={[0, Math.PI, 0]} isNight={isNight} />

      {/* Hot Air Balloon rising with Family Savings */}
      <SavingsHotAirBalloon savingsRatio={savingsRatio} />

      {/* Healthy Budget Rainbow OR Over-Budget Rain */}
      {showRainbow && <BudgetRainbow3D />}
      {showRain && <OverBudgetRain3D />}
    </group>
  );
}
