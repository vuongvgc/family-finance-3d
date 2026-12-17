import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Float, RoundedBox, Stars } from '@react-three/drei';
import * as THREE from 'three';
import type { TimeOfDay } from './SceneLighting';
import type { WeatherCondition } from '../../types/finance';
import { PARTICLE_SCALE } from '../../lib/devicePerf';

const CLOUD_PUFF_MAIN = new THREE.SphereGeometry(0.52, 12, 12);
const CLOUD_PUFF_RIGHT = new THREE.SphereGeometry(0.38, 10, 10);
const CLOUD_PUFF_LEFT = new THREE.SphereGeometry(0.34, 10, 10);

interface LivingWorldEffectsProps {
  timeOfDay: TimeOfDay;
  isOverBudget: boolean;
  weatherCondition?: WeatherCondition;
  ecoMode?: boolean;
}

/** Cute mini airplane smoothly orbiting high above the Family Island */
function OrbitingAirplane() {
  const planeRef = useRef<THREE.Group>(null);
  const propRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime() * 0.35;
    if (planeRef.current) {
      const rx = 5.4;
      const rz = 4.6;
      const x = Math.cos(t) * rx;
      const z = Math.sin(t) * rz;
      const y = 3.9 + Math.sin(t * 2.2) * 0.25;
      planeRef.current.position.set(x, y, z);

      // Face tangent direction + slight bank into the turn
      const dx = -Math.sin(t) * rx;
      const dz = Math.cos(t) * rz;
      planeRef.current.rotation.y = Math.atan2(dx, dz);
      planeRef.current.rotation.z = 0.22;
    }
    if (propRef.current) {
      propRef.current.rotation.z += 0.45;
    }
  });

  return (
    <group ref={planeRef}>
      {/* Fuselage */}
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <capsuleGeometry args={[0.09, 0.44, 8, 12]} />
        <meshStandardMaterial color="#ffffff" roughness={0.25} metalness={0.15} />
      </mesh>
      {/* Wings */}
      <RoundedBox args={[0.78, 0.04, 0.18]} radius={0.02} position={[0, 0, 0.04]} castShadow>
        <meshStandardMaterial color="#38bdf8" roughness={0.3} />
      </RoundedBox>
      {/* Tail fin */}
      <RoundedBox args={[0.04, 0.2, 0.14]} radius={0.01} position={[0, 0.12, -0.24]} castShadow>
        <meshStandardMaterial color="#f43f5e" roughness={0.3} />
      </RoundedBox>
      {/* Spinning Propeller */}
      <mesh ref={propRef} position={[0, 0, 0.32]}>
        <boxGeometry args={[0.28, 0.035, 0.02]} />
        <meshStandardMaterial color="#facc15" />
      </mesh>
    </group>
  );
}

/** Gently drifting fluffy cloud */
function DriftingCloud({
  initialX,
  y,
  z,
  speed,
  scale = 1,
  color,
}: {
  initialX: number;
  y: number;
  z: number;
  speed: number;
  scale?: number;
  color: string;
}) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const span = 18;
    const x = ((((initialX + clock.getElapsedTime() * speed + span / 2) % span) + span) % span) - span / 2;
    ref.current.position.x = x;
  });

  return (
    <group ref={ref} position={[initialX, y, z]} scale={scale}>
      <mesh geometry={CLOUD_PUFF_MAIN}>
        <meshStandardMaterial color={color} roughness={0.95} />
      </mesh>
      <mesh position={[0.45, -0.08, 0.06]} geometry={CLOUD_PUFF_RIGHT}>
        <meshStandardMaterial color={color} roughness={0.95} />
      </mesh>
      <mesh position={[-0.42, -0.1, -0.05]} geometry={CLOUD_PUFF_LEFT}>
        <meshStandardMaterial color={color} roughness={0.95} />
      </mesh>
    </group>
  );
}

/** Small Ghibli-style floating rock fragments around the island rim */
const FLOATING_ROCKS: { pos: [number, number, number]; scale: number; speed: number }[] = [
  { pos: [-5.6, -0.6, -2.2], scale: 0.42, speed: 1.4 },
  { pos: [5.7, -0.4, -2.4], scale: 0.36, speed: 1.7 },
  { pos: [-5.3, -0.9, 2.8], scale: 0.32, speed: 1.2 },
  { pos: [3.2, -1.0, 5.1], scale: 0.4, speed: 1.5 },
  { pos: [-1.1, -1.1, 5.0], scale: 0.3, speed: 1.8 },
];

export function LivingWorldEffects({
  timeOfDay,
  isOverBudget,
  weatherCondition,
  ecoMode = false,
}: LivingWorldEffectsProps) {
  const isNight = timeOfDay === 'night';
  const isStormy =
    weatherCondition === 'heavy_rain' || weatherCondition === 'thunderstorm';
  const isCloudyOrRainy =
    isStormy ||
    weatherCondition === 'cloudy' ||
    weatherCondition === 'rain' ||
    weatherCondition === 'drizzle' ||
    weatherCondition === 'fog';
  const cloudColor = isNight
    ? isStormy
      ? '#1e293b'
      : '#334155'
    : isStormy
      ? '#64748b'
      : isCloudyOrRainy || isOverBudget
        ? '#cbd5e1'
        : '#ffffff';

  return (
    <group>
      {/* Starry Night Sky + Glowing Moon in Night Mode (hidden in heavy rain/storm) */}
      {isNight && !isStormy && (
        <>
          {!ecoMode && !isCloudyOrRainy && (
            <Stars
              radius={28}
              depth={20}
              count={Math.round(800 * PARTICLE_SCALE)}
              factor={2.8}
              saturation={0.2}
              fade
              speed={0.8}
            />
          )}
          <Float speed={ecoMode ? 0 : 1} floatIntensity={0.2} rotationIntensity={0}>
            <mesh position={[5.2, 6.2, -7.5]}>
              <sphereGeometry args={[0.78, 18, 18]} />
              <meshStandardMaterial
                color="#fef9c3"
                emissive="#fde047"
                emissiveIntensity={0.85}
                roughness={0.35}
              />
            </mesh>
          </Float>
        </>
      )}

      {/* Orbiting Mini Airplane & Drifting Clouds (skipped in Eco Mode to save battery) */}
      {!ecoMode && (
        <>
          <OrbitingAirplane />
          <DriftingCloud initialX={-5.5} y={4.2} z={-4.2} speed={0.22} scale={1.1} color={cloudColor} />
          <DriftingCloud initialX={2.8} y={4.7} z={-5.2} speed={0.16} scale={0.9} color={cloudColor} />
          <DriftingCloud initialX={-1.2} y={3.8} z={-6.4} speed={0.28} scale={0.8} color={cloudColor} />
          {isCloudyOrRainy && (
            <>
              <DriftingCloud initialX={-3.4} y={4.9} z={-2.8} speed={0.2} scale={1.2} color={cloudColor} />
              <DriftingCloud initialX={4.4} y={4.3} z={-3.1} speed={0.25} scale={1.05} color={cloudColor} />
            </>
          )}
        </>
      )}

      {/* Ghibli-style Floating Mini Rocks around Island Rim */}
      {FLOATING_ROCKS.map((rock, idx) => (
        <Float key={idx} speed={rock.speed} floatIntensity={0.35} rotationIntensity={0.15}>
          <group position={rock.pos} scale={rock.scale}>
            <mesh>
              <dodecahedronGeometry args={[0.65, 0]} />
              <meshStandardMaterial color="#c2410c" roughness={0.95} />
            </mesh>
            <mesh position={[0, 0.35, 0]}>
              <cylinderGeometry args={[0.52, 0.6, 0.2, 7]} />
              <meshStandardMaterial color="#86efac" roughness={0.85} />
            </mesh>
          </group>
        </Float>
      ))}
    </group>
  );
}
