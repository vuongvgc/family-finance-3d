import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import type { TimeOfDay } from './SceneLighting';
import { IS_MOBILE_DEVICE } from '../../lib/devicePerf';

interface IslandAtmosphere3DProps {
  timeOfDay: TimeOfDay;
  netWorth: number;
  ecoMode?: boolean;
}

/**
 * 1. Cute 3D Rubber Duckie bobbing on the sea ring around the island
 */
function RubberDuckie({ ecoMode }: { ecoMode: boolean }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (ecoMode || !ref.current) return;
    const t = clock.getElapsedTime();
    const angle = t * 0.16 + 0.8;
    const r = 6.2;
    ref.current.position.set(
      Math.cos(angle) * r,
      -1.08 + Math.sin(t * 2.4) * 0.06,
      Math.sin(angle) * r
    );
    ref.current.rotation.y = -angle;
    ref.current.rotation.z = Math.sin(t * 2.2) * 0.08;
  });

  return (
    <group ref={ref} position={[4.5, -1.08, 4.2]}>
      {/* Duck Body */}
      <mesh scale={[1.25, 0.85, 0.95]} castShadow>
        <sphereGeometry args={[0.24, 16, 16]} />
        <meshStandardMaterial color="#facc15" roughness={0.3} />
      </mesh>
      {/* Duck Head */}
      <mesh position={[0.18, 0.22, 0]} castShadow>
        <sphereGeometry args={[0.16, 14, 14]} />
        <meshStandardMaterial color="#fde047" roughness={0.3} />
      </mesh>
      {/* Orange Beak */}
      <mesh position={[0.34, 0.2, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <coneGeometry args={[0.055, 0.12, 10]} />
        <meshStandardMaterial color="#f97316" roughness={0.4} />
      </mesh>
      {/* Eyes */}
      <mesh position={[0.28, 0.27, 0.09]}>
        <sphereGeometry args={[0.025, 8, 8]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <mesh position={[0.28, 0.27, -0.09]}>
        <sphereGeometry args={[0.025, 8, 8]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
    </group>
  );
}

/**
 * 1b. Cute Origami Paper Boat drifting on the opposite side of the sea ring
 */
function PaperBoat({ ecoMode }: { ecoMode: boolean }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (ecoMode || !ref.current) return;
    const t = clock.getElapsedTime();
    const angle = -t * 0.12 + 3.6;
    const r = 6.35;
    ref.current.position.set(
      Math.cos(angle) * r,
      -1.12 + Math.sin(t * 2.0 + 1.2) * 0.05,
      Math.sin(angle) * r
    );
    ref.current.rotation.y = -angle + Math.PI;
    ref.current.rotation.x = Math.sin(t * 1.9) * 0.07;
  });

  return (
    <group ref={ref} position={[-5.2, -1.12, -3.5]}>
      {/* Hull */}
      <mesh rotation={[0, 0, 0]} scale={[1.5, 0.55, 0.7]} castShadow>
        <cylinderGeometry args={[0.28, 0.16, 0.26, 6]} />
        <meshStandardMaterial color="#ffffff" roughness={0.6} />
      </mesh>
      {/* Sail */}
      <mesh position={[0, 0.26, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[0.2, 0.42, 3]} />
        <meshStandardMaterial color="#e0f2fe" roughness={0.5} />
      </mesh>
    </group>
  );
}

/**
 * 1c. Mini Waterfall cascading off the front-left cliff edge into the sea ring
 */
function MiniWaterfall({ ecoMode }: { ecoMode: boolean }) {
  const dropsRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (ecoMode || !dropsRef.current) return;
    const t = clock.getElapsedTime();
    dropsRef.current.children.forEach((child, idx) => {
      const phase = (t * 1.6 + idx * 0.25) % 1;
      child.position.y = -0.15 - phase * 1.1;
      child.position.z = 0.08 + phase * 0.24;
      const s = 0.7 + Math.sin(phase * Math.PI) * 0.45;
      child.scale.setScalar(s);
    });
  });

  return (
    <group position={[-4.55, 0, 1.0]} rotation={[0, -Math.PI / 2, 0]}>
      {/* Stream top */}
      <RoundedBox args={[0.72, 0.06, 0.8]} radius={0.02} position={[0, 0.01, -0.25]}>
        <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.25} roughness={0.15} />
      </RoundedBox>
      {/* Vertical Waterfall Sheet */}
      <RoundedBox args={[0.64, 1.25, 0.12]} radius={0.05} position={[0, -0.6, 0.16]}>
        <meshStandardMaterial
          color="#7dd3fc"
          emissive="#38bdf8"
          emissiveIntensity={0.35}
          transparent
          opacity={0.78}
          roughness={0.12}
        />
      </RoundedBox>
      {/* Falling Foam Drops */}
      <group ref={dropsRef}>
        {[-0.2, 0, 0.2, -0.1].map((x, idx) => (
          <mesh key={idx} position={[x, -0.5, 0.22]}>
            <sphereGeometry args={[0.09, 8, 8]} />
            <meshStandardMaterial color="#ffffff" transparent opacity={0.85} />
          </mesh>
        ))}
      </group>
      {/* Splash Foam Ring at bottom */}
      <mesh position={[0, -1.16, 0.28]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.2, 0.55, 18]} />
        <meshBasicMaterial color="#e0f2fe" transparent opacity={0.7} />
      </mesh>
    </group>
  );
}

/**
 * 2a. Pastel Butterflies gliding around the island garden during Daytime / Sunset
 */
function GardenButterflies({ ecoMode }: { ecoMode: boolean }) {
  const groupRef = useRef<THREE.Group>(null);
  const configs = useMemo(
    () => [
      { color: '#f472b6', cx: 1.0, cz: -2.4, r: 1.3, y: 1.45, speed: 0.9, phase: 0 },
      { color: '#38bdf8', cx: -2.2, cz: 0.4, r: 1.1, y: 1.3, speed: 1.1, phase: 2.1 },
      { color: '#facc15', cx: 2.4, cz: 0.6, r: 1.0, y: 1.5, speed: 0.85, phase: 4.0 },
      { color: '#c084fc', cx: -0.5, cz: -0.2, r: 1.4, y: 1.75, speed: 1.0, phase: 5.2 },
    ],
    []
  );

  useFrame(({ clock }) => {
    if (ecoMode || !groupRef.current) return;
    const t = clock.getElapsedTime();
    groupRef.current.children.forEach((bf, i) => {
      const c = configs[i];
      if (!c) return;
      const a = t * c.speed + c.phase;
      bf.position.set(
        c.cx + Math.cos(a) * c.r,
        c.y + Math.sin(t * 3.2 + c.phase) * 0.22,
        c.cz + Math.sin(a * 1.3) * c.r * 0.75
      );
      bf.rotation.y = -a;
      // Wing flap on left/right children
      const flap = Math.sin(t * 16 + c.phase) * 0.65;
      if (bf.children[0]) bf.children[0].rotation.z = flap;
      if (bf.children[1]) bf.children[1].rotation.z = -flap;
    });
  });

  return (
    <group ref={groupRef}>
      {configs.map((c, idx) => (
        <group key={idx} position={[c.cx, c.y, c.cz]}>
          <mesh position={[-0.07, 0, 0]}>
            <boxGeometry args={[0.13, 0.015, 0.1]} />
            <meshStandardMaterial color={c.color} emissive={c.color} emissiveIntensity={0.25} />
          </mesh>
          <mesh position={[0.07, 0, 0]}>
            <boxGeometry args={[0.13, 0.015, 0.1]} />
            <meshStandardMaterial color={c.color} emissive={c.color} emissiveIntensity={0.25} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/**
 * 2b. Glowing Golden Fireflies drifting around the island at Night!
 */
function NightFireflies({ ecoMode }: { ecoMode: boolean }) {
  const count = IS_MOBILE_DEVICE ? 10 : 16;
  const ref = useRef<THREE.Group>(null);

  const seeds = useMemo(
    () =>
      Array.from({ length: count }).map((_, i) => ({
        angle: (i / count) * Math.PI * 2,
        radius: 2.2 + (i % 4) * 0.85,
        y: 0.7 + (i % 3) * 0.65,
        speed: 0.35 + (i % 5) * 0.08,
        phase: i * 1.17,
      })),
    [count]
  );

  useFrame(({ clock }) => {
    if (ecoMode || !ref.current) return;
    const t = clock.getElapsedTime();
    ref.current.children.forEach((orb, i) => {
      const s = seeds[i];
      if (!s) return;
      const a = s.angle + t * s.speed * 0.4;
      orb.position.set(
        Math.cos(a) * s.radius,
        s.y + Math.sin(t * 2.2 + s.phase) * 0.28,
        Math.sin(a) * s.radius
      );
      const pulse = 0.65 + Math.sin(t * 4.5 + s.phase) * 0.45;
      orb.scale.setScalar(pulse);
    });
  });

  return (
    <group ref={ref}>
      {seeds.map((s, idx) => (
        <mesh
          key={idx}
          position={[Math.cos(s.angle) * s.radius, s.y, Math.sin(s.angle) * s.radius]}
        >
          <sphereGeometry args={[0.055, 8, 8]} />
          <meshBasicMaterial color="#fef08a" />
        </mesh>
      ))}
    </group>
  );
}

/**
 * 5. Island Evolution Props unlocked as Family Net Worth grows:
 *    - Always / Tier 1: Colorful Garden Flower Beds
 *    - Tier 2 (Net Worth >= 50tr OR Night): Warm Fairy String Lights
 *    - Tier 3 (Net Worth >= 150tr): Animated Courtyard Mini Fountain
 */
function NetWorthEvolutionProps({
  netWorth,
  timeOfDay,
  ecoMode,
}: {
  netWorth: number;
  timeOfDay: TimeOfDay;
  ecoMode: boolean;
}) {
  const fountainRef = useRef<THREE.Group>(null);
  const showStringLights = netWorth >= 50_000_000 || timeOfDay === 'night';
  const showFountain = netWorth >= 150_000_000;

  useFrame(({ clock }) => {
    if (ecoMode || !fountainRef.current) return;
    const t = clock.getElapsedTime();
    fountainRef.current.children.forEach((drop, idx) => {
      const p = (t * 1.8 + idx * 0.25) % 1;
      const angle = (idx / 4) * Math.PI * 2;
      drop.position.set(
        Math.cos(angle) * p * 0.32,
        0.42 + Math.sin(p * Math.PI) * 0.35,
        Math.sin(angle) * p * 0.32
      );
      drop.scale.setScalar(0.6 + Math.sin(p * Math.PI) * 0.5);
    });
  });

  const flowerClusters: { pos: [number, number, number]; color: string }[] = [
    { pos: [-2.1, 0.08, -2.55], color: '#f43f5e' },
    { pos: [-1.85, 0.08, -2.75], color: '#facc15' },
    { pos: [1.55, 0.08, -2.45], color: '#ec4899' },
    { pos: [3.2, 0.08, -2.45], color: '#a855f7' },
    { pos: [-3.9, 0.08, 0.75], color: '#fb923c' },
    { pos: [3.65, 0.08, 2.25], color: '#38bdf8' },
  ];

  return (
    <group>
      {/* Tier 1: Colorful Garden Flowers */}
      {flowerClusters.map((fl, idx) => (
        <group key={idx} position={fl.pos}>
          <mesh position={[0, 0.04, 0]}>
            <sphereGeometry args={[0.12, 8, 8]} />
            <meshStandardMaterial color="#22c55e" roughness={0.8} />
          </mesh>
          <mesh position={[0.04, 0.13, 0.03]}>
            <sphereGeometry args={[0.06, 8, 8]} />
            <meshStandardMaterial color={fl.color} emissive={fl.color} emissiveIntensity={0.2} />
          </mesh>
          <mesh position={[-0.05, 0.12, -0.02]}>
            <sphereGeometry args={[0.05, 8, 8]} />
            <meshStandardMaterial color="#fef08a" />
          </mesh>
        </group>
      ))}

      {/* Tier 2: Warm Fairy String Lights */}
      {showStringLights && (
        <group position={[0.6, 0, -2.35]}>
          {[-1.2, -0.6, 0, 0.6, 1.2].map((x, idx) => (
            <mesh key={idx} position={[x, 1.55 - Math.cos(x) * 0.18, 0]}>
              <sphereGeometry args={[0.055, 8, 8]} />
              <meshStandardMaterial
                color="#fef08a"
                emissive="#facc15"
                emissiveIntensity={timeOfDay === 'night' ? 1.4 : 0.6}
              />
            </mesh>
          ))}
        </group>
      )}

      {/* Tier 3: Courtyard Mini Fountain */}
      {showFountain && (
        <group position={[-0.05, 0, 0.35]}>
          <mesh position={[0, 0.12, 0]} castShadow>
            <cylinderGeometry args={[0.52, 0.58, 0.24, 20]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.22, 0]}>
            <cylinderGeometry args={[0.45, 0.45, 0.06, 20]} />
            <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.35} roughness={0.15} />
          </mesh>
          <mesh position={[0, 0.34, 0]} castShadow>
            <cylinderGeometry args={[0.08, 0.12, 0.32, 12]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.45} />
          </mesh>
          <group ref={fountainRef}>
            {[0, 1, 2, 3].map((i) => (
              <mesh key={i} position={[0, 0.5, 0]}>
                <sphereGeometry args={[0.055, 8, 8]} />
                <meshStandardMaterial color="#bae6fd" emissive="#38bdf8" emissiveIntensity={0.4} />
              </mesh>
            ))}
          </group>
        </group>
      )}
    </group>
  );
}

export function IslandAtmosphere3D({
  timeOfDay,
  netWorth,
  ecoMode = false,
}: IslandAtmosphere3DProps) {
  const seaRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (ecoMode || !seaRef.current) return;
    const t = clock.getElapsedTime();
    seaRef.current.position.y = -1.22 + Math.sin(t * 1.1) * 0.04;
  });

  const seaColor = timeOfDay === 'night' ? '#0369a1' : timeOfDay === 'sunset' ? '#38bdf8' : '#22d3ee';

  return (
    <group>
      {/* 1. Shimmering Sea Ring surrounding the Floating Island */}
      <mesh ref={seaRef} position={[0, -1.22, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <ringGeometry args={[4.4, 7.6, 48]} />
        <meshStandardMaterial
          color={seaColor}
          emissive={seaColor}
          emissiveIntensity={timeOfDay === 'night' ? 0.18 : 0.1}
          roughness={0.18}
          metalness={0.12}
          transparent
          opacity={0.72}
        />
      </mesh>

      {/* Cute Waterfall + Rubber Duckie + Paper Boat */}
      <MiniWaterfall ecoMode={ecoMode} />
      <RubberDuckie ecoMode={ecoMode} />
      <PaperBoat ecoMode={ecoMode} />

      {/* 2. Daytime Butterflies vs Nighttime Fireflies */}
      {timeOfDay === 'night' ? (
        <NightFireflies ecoMode={ecoMode} />
      ) : (
        <GardenButterflies ecoMode={ecoMode} />
      )}

      {/* 5. Net Worth Evolution Props (Flowers, Fairy Lights, Mini Fountain) */}
      <NetWorthEvolutionProps netWorth={netWorth} timeOfDay={timeOfDay} ecoMode={ecoMode} />
    </group>
  );
}
