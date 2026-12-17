import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Float, Html } from '@react-three/drei';
import * as THREE from 'three';
import { PARTICLE_SCALE } from '../../lib/devicePerf';
import type { ActiveCelebration, CelebrationTheme } from '../../lib/worldMeta';

export type { ActiveCelebration, CelebrationTheme };

const CELEBRATION_DUMMY = new THREE.Object3D();
const CONFETTI_GEO = new THREE.PlaneGeometry(0.11, 0.065);
const HEART_PARTICLE_GEO = new THREE.OctahedronGeometry(0.065, 0);

const CONFETTI_COLORS = ['#f43f5e', '#facc15', '#38bdf8', '#a855f7', '#4ade80', '#fb923c'];
const WEDDING_COLORS = ['#ffffff', '#fbcfe8', '#fde68a', '#fda4af'];
const LOVE_COLORS = ['#f43f5e', '#ec4899', '#fb7185', '#f9a8d4'];

/** Single-draw-call InstancedMesh confetti / rose petals / rising love hearts */
function CelebrationParticles3D({ theme }: { theme: CelebrationTheme }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const isRising = theme === 'love';

  const geometry = useMemo(
    () => (theme === 'love' ? HEART_PARTICLE_GEO : CONFETTI_GEO),
    [theme]
  );

  const material = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#ffffff',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.92,
      }),
    []
  );

  useEffect(() => {
    return () => material.dispose();
  }, [material]);

  const items = useMemo(() => {
    const palette =
      theme === 'birthday'
        ? CONFETTI_COLORS
        : theme === 'wedding'
          ? WEDDING_COLORS
          : LOVE_COLORS;
    const count = Math.max(18, Math.round(56 * PARTICLE_SCALE));
    return Array.from({ length: count }).map((_, idx) => ({
      x: (Math.random() - 0.5) * 9.5,
      z: (Math.random() - 0.5) * 8.2,
      phase: Math.random(),
      speed: isRising ? 0.14 + Math.random() * 0.14 : 0.2 + Math.random() * 0.18,
      swayAmp: 0.45 + Math.random() * 0.5,
      swayFreq: 0.9 + Math.random() * 1.2,
      spin: 1.5 + Math.random() * 2.5,
      scale: 0.75 + Math.random() * 0.65,
      colorHex: palette[idx % palette.length],
    }));
  }, [theme, isRising]);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const c = new THREE.Color();
    for (let i = 0; i < items.length; i++) {
      c.set(items[i].colorHex);
      mesh.setColorAt(i, c);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [items]);

  useFrame(({ clock }) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const t = clock.getElapsedTime();

    for (let i = 0; i < items.length; i++) {
      const p = items[i];
      const prog = (t * p.speed + p.phase) % 1;
      const y = isRising ? 0.3 + prog * 4.9 : 5.4 - prog * 5.2;
      const x = p.x + Math.sin(t * p.swayFreq + p.phase * 6.28) * p.swayAmp;
      const z = p.z + Math.cos(t * p.swayFreq * 0.8 + p.phase * 6.28) * (p.swayAmp * 0.6);

      CELEBRATION_DUMMY.position.set(x, y, z);
      CELEBRATION_DUMMY.rotation.set(t * p.spin, t * p.spin * 0.85, Math.sin(t * 2 + p.phase));
      CELEBRATION_DUMMY.scale.setScalar(
        isRising ? p.scale * (0.7 + Math.sin(t * 3 + p.phase * 6) * 0.3) : p.scale
      );
      CELEBRATION_DUMMY.updateMatrix();
      mesh.setMatrixAt(i, CELEBRATION_DUMMY.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={meshRef}
      key={theme}
      args={[geometry, material, items.length]}
      frustumCulled={false}
    />
  );
}

/** Cute sculpted 3D Heart (made from two tilted rounded lobes) */
function CuteHeart3D({
  position,
  scale = 1,
  color = '#f43f5e',
}: {
  position: [number, number, number];
  scale?: number;
  color?: string;
}) {
  return (
    <Float speed={2.2} floatIntensity={0.22} rotationIntensity={0.2}>
      <group position={position} scale={scale}>
        <mesh position={[-0.12, 0.08, 0]} castShadow>
          <sphereGeometry args={[0.18, 14, 14]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.35} roughness={0.3} />
        </mesh>
        <mesh position={[0.12, 0.08, 0]} castShadow>
          <sphereGeometry args={[0.18, 14, 14]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.35} roughness={0.3} />
        </mesh>
        <mesh position={[0, -0.09, 0]} rotation={[0, 0, Math.PI]} castShadow>
          <coneGeometry args={[0.26, 0.34, 14]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.35} roughness={0.3} />
        </mesh>
      </group>
    </Float>
  );
}

/** 🎂 BIRTHDAY 3D SET: 2-tier glowing cake + flickering candles + party balloons */
function BirthdayProps3D() {
  const flamesRef = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!flamesRef.current) return;
    const s = 0.9 + Math.sin(clock.getElapsedTime() * 14) * 0.18;
    flamesRef.current.scale.set(1, s, 1);
  });

  const balloons: Array<{ pos: [number, number, number]; color: string }> = [
    { pos: [-2.15, 2.25, 0.75], color: '#f43f5e' },
    { pos: [-1.75, 2.55, 1.0], color: '#facc15' },
    { pos: [0.35, 2.3, 0.95], color: '#38bdf8' },
    { pos: [0.75, 2.5, 0.7], color: '#a855f7' },
    { pos: [-0.8, 2.75, 1.3], color: '#4ade80' },
  ];

  return (
    <group>
      {/* 2-Tier Birthday Cake on the courtyard path */}
      <group position={[-0.7, 0.06, 1.35]}>
        {/* Cake Plate */}
        <mesh position={[0, 0.03, 0]} receiveShadow>
          <cylinderGeometry args={[0.56, 0.5, 0.06, 20]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.25} />
        </mesh>
        {/* Bottom Tier (Strawberry Pink) */}
        <mesh position={[0, 0.22, 0]} castShadow>
          <cylinderGeometry args={[0.44, 0.44, 0.32, 20]} />
          <meshStandardMaterial color="#fbcfe8" roughness={0.5} />
        </mesh>
        {/* Cream Frosting Rim */}
        <mesh position={[0, 0.38, 0]}>
          <torusGeometry args={[0.42, 0.05, 8, 20]} />
          <meshStandardMaterial color="#ffffff" roughness={0.4} />
        </mesh>
        {/* Top Tier (Vanilla Cream) */}
        <mesh position={[0, 0.52, 0]} castShadow>
          <cylinderGeometry args={[0.29, 0.29, 0.26, 20]} />
          <meshStandardMaterial color="#fef3c7" roughness={0.5} />
        </mesh>
        {/* Pink Glaze Top */}
        <mesh position={[0, 0.65, 0]}>
          <cylinderGeometry args={[0.3, 0.3, 0.04, 20]} />
          <meshStandardMaterial color="#ec4899" roughness={0.35} />
        </mesh>
        {/* 3 Candles */}
        {[
          [-0.1, 0.76, 0.05],
          [0, 0.78, -0.06],
          [0.1, 0.76, 0.05],
        ].map(([x, y, z], idx) => (
          <mesh key={idx} position={[x, y, z]}>
            <cylinderGeometry args={[0.024, 0.024, 0.2, 8]} />
            <meshStandardMaterial color={idx === 1 ? '#38bdf8' : '#facc15'} />
          </mesh>
        ))}
        {/* Flickering Candle Flames */}
        <group ref={flamesRef} position={[0, 0.89, 0]}>
          {[
            [-0.1, 0, 0.05],
            [0, 0.02, -0.06],
            [0.1, 0, 0.05],
          ].map(([x, y, z], idx) => (
            <mesh key={idx} position={[x, y, z]}>
              <sphereGeometry args={[0.045, 8, 8]} />
              <meshStandardMaterial
                color="#fef08a"
                emissive="#f59e0b"
                emissiveIntensity={1.8}
              />
            </mesh>
          ))}
        </group>
      </group>

      {/* Party Balloons */}
      {balloons.map((b, idx) => (
        <Float key={idx} speed={2 + idx * 0.25} floatIntensity={0.22} rotationIntensity={0.08}>
          <group position={b.pos}>
            <mesh castShadow scale={[1, 1.15, 1]}>
              <sphereGeometry args={[0.22, 16, 16]} />
              <meshStandardMaterial color={b.color} roughness={0.2} metalness={0.1} />
            </mesh>
            <mesh position={[0, -0.45, 0]}>
              <cylinderGeometry args={[0.008, 0.008, 0.55, 6]} />
              <meshBasicMaterial color="#cbd5e1" />
            </mesh>
          </group>
        </Float>
      ))}
    </group>
  );
}

/** 💍 WEDDING ANNIVERSARY 3D SET: Floral wedding arch + interlocking golden rings */
function WeddingProps3D() {
  const ringsRef = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (ringsRef.current) {
      ringsRef.current.rotation.y = clock.getElapsedTime() * 0.7;
    }
  });

  return (
    <group>
      {/* Romantic Floral Arch over the Garden Path */}
      <group position={[-0.7, 0.05, 1.35]}>
        <mesh position={[0, 0.9, 0]} castShadow>
          <torusGeometry args={[0.92, 0.08, 12, 28, Math.PI]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.4} />
        </mesh>
        {/* Left & Right Columns */}
        <mesh position={[-0.92, 0.45, 0]} castShadow>
          <cylinderGeometry args={[0.075, 0.09, 0.9, 12]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.4} />
        </mesh>
        <mesh position={[0.92, 0.45, 0]} castShadow>
          <cylinderGeometry args={[0.075, 0.09, 0.9, 12]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.4} />
        </mesh>
        {/* Blush & White Roses decorating the Arch */}
        {[
          [-0.86, 1.25, 0.05, '#fda4af'],
          [-0.55, 1.65, 0.05, '#ffffff'],
          [0, 1.84, 0.06, '#f43f5e'],
          [0.55, 1.65, 0.05, '#ffffff'],
          [0.86, 1.25, 0.05, '#fda4af'],
        ].map(([x, y, z, color], idx) => (
          <mesh key={idx} position={[x as number, y as number, z as number]}>
            <dodecahedronGeometry args={[0.13, 0]} />
            <meshStandardMaterial color={color as string} roughness={0.45} />
          </mesh>
        ))}

        {/* Interlocking Glowing Golden Wedding Rings floating above the arch */}
        <Float speed={1.8} floatIntensity={0.16} rotationIntensity={0}>
          <group ref={ringsRef} position={[0, 2.38, 0]}>
            <mesh position={[-0.14, 0, 0]} rotation={[0.25, 0.35, 0]}>
              <torusGeometry args={[0.22, 0.045, 12, 24]} />
              <meshStandardMaterial
                color="#facc15"
                emissive="#f59e0b"
                emissiveIntensity={0.55}
                metalness={0.85}
                roughness={0.15}
              />
            </mesh>
            <mesh position={[0.14, 0, 0]} rotation={[-0.25, -0.35, 0]}>
              <torusGeometry args={[0.22, 0.045, 12, 24]} />
              <meshStandardMaterial
                color="#fde047"
                emissive="#f59e0b"
                emissiveIntensity={0.55}
                metalness={0.85}
                roughness={0.15}
              />
            </mesh>
          </group>
        </Float>
      </group>

      {/* Subtle Floating Hearts flanking the arch */}
      <CuteHeart3D position={[-2.1, 2.0, 0.9]} scale={0.85} color="#fda4af" />
      <CuteHeart3D position={[0.7, 2.1, 0.9]} scale={0.85} color="#fb7185" />
    </group>
  );
}

/** 💕 LOVE / DATING ANNIVERSARY 3D SET: Glowing floating hearts & romantic bouquet */
function LoveAnniversaryProps3D() {
  return (
    <group>
      {/* Centerpiece Giant Glowing Heart above the garden path */}
      <CuteHeart3D position={[-0.7, 1.95, 1.35]} scale={1.45} color="#f43f5e" />
      <CuteHeart3D position={[-1.85, 1.75, 0.85]} scale={0.9} color="#ec4899" />
      <CuteHeart3D position={[0.45, 1.85, 0.95]} scale={0.95} color="#fb7185" />
      <CuteHeart3D position={[-0.15, 2.55, 0.4]} scale={0.7} color="#f9a8d4" />
      <CuteHeart3D position={[-1.35, 2.5, 0.45]} scale={0.65} color="#fda4af" />

      {/* Cute Romantic Rose Bouquet Stand on the courtyard */}
      <group position={[-0.7, 0.05, 1.35]}>
        <mesh position={[0, 0.16, 0]} castShadow>
          <cylinderGeometry args={[0.22, 0.14, 0.32, 14]} />
          <meshStandardMaterial color="#fbcfe8" roughness={0.4} />
        </mesh>
        {[
          [0, 0.4, 0, '#f43f5e'],
          [-0.13, 0.36, 0.08, '#ec4899'],
          [0.13, 0.36, 0.08, '#fb7185'],
          [-0.08, 0.37, -0.1, '#f43f5e'],
          [0.09, 0.37, -0.1, '#f9a8d4'],
        ].map(([x, y, z, color], idx) => (
          <mesh key={idx} position={[x as number, y as number, z as number]} castShadow>
            <dodecahedronGeometry args={[0.11, 0]} />
            <meshStandardMaterial color={color as string} roughness={0.45} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

export function EventCelebration3D({
  celebration,
  ecoMode = false,
  onClickBanner,
}: {
  celebration: ActiveCelebration | null;
  ecoMode?: boolean;
  onClickBanner?: () => void;
}) {
  if (!celebration) return null;

  const { event, theme, milestoneYears } = celebration;
  const emoji = theme === 'birthday' ? '🎂' : theme === 'wedding' ? '💍' : '💕';
  const milestoneText = milestoneYears
    ? theme === 'birthday'
      ? ` · Tròn ${milestoneYears} tuổi`
      : ` · ${milestoneYears} năm`
    : '';

  const badgeGradient =
    theme === 'birthday'
      ? 'from-pink-500 via-rose-500 to-amber-500'
      : theme === 'wedding'
        ? 'from-amber-400 via-rose-400 to-pink-500'
        : 'from-rose-500 via-pink-500 to-fuchsia-500';

  return (
    <group>
      {!ecoMode && <CelebrationParticles3D theme={theme} />}

      {theme === 'birthday' && <BirthdayProps3D />}
      {theme === 'wedding' && <WeddingProps3D />}
      {theme === 'love' && <LoveAnniversaryProps3D />}

      {/* Floating 3D Celebration Banner */}
      <Html position={[-0.7, 3.15, 1.35]} center distanceFactor={13} zIndexRange={[18, 0]}>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onClickBanner?.();
          }}
          className={`flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r ${badgeGradient} text-white shadow-lg border-2 border-white/90 whitespace-nowrap cursor-pointer hover:scale-105 transition-transform`}
        >
          <span className="text-sm leading-none">{emoji}</span>
          <span className="text-[11px] font-extrabold drop-shadow-sm">
            {event.title}
            {milestoneText}
          </span>
        </button>
      </Html>
    </group>
  );
}
