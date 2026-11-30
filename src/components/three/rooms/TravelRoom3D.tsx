import { Suspense, useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, Float, OrbitControls, RoundedBox } from '@react-three/drei';
import {
  FAMILY_MEMBERS,
  type MemberFilter,
  type Transaction,
} from '../../../types/finance';
import { ChibiCharacter } from '../ChibiCharacter';
import { GlbModel } from '../GlbModel';
import { SceneLighting } from '../SceneLighting';
import { ResponsiveFov } from '../ResponsiveFov';
import { CanvasPerf } from '../CanvasPerf';
import { OPTIMAL_DPR, OPTIMAL_GL_CONFIG } from '../../../lib/devicePerf';
import { RoomStation } from './RoomStation';

interface TravelRoom3DProps {
  activeMember: MemberFilter;
  selectedCategory: string | null;
  transactions: Transaction[];
  paused?: boolean;
  onSelectCategory: (cat: string | null) => void;
}

export function TravelRoom3D({
  activeMember,
  selectedCategory,
  transactions,
  paused = false,
  onSelectCategory,
}: TravelRoom3DProps) {
  const totals = useMemo(() => {
    const filtered = transactions.filter(
      (t) =>
        t.zone === 'travel' &&
        (activeMember === 'all' || t.member_id === activeMember)
    );
    return {
      trip: filtered.filter((t) => t.category === 'travel_trip').reduce((s, t) => s + t.amount, 0),
      dining: filtered.filter((t) => t.category === 'travel_dining').reduce((s, t) => s + t.amount, 0),
      friends: filtered.filter((t) => t.category === 'friends_hangout').reduce((s, t) => s + t.amount, 0),
    };
  }, [transactions, activeMember]);

  const activeMemberObj =
    activeMember === 'all'
      ? FAMILY_MEMBERS[0]
      : FAMILY_MEMBERS.find((m) => m.id === activeMember) ?? FAMILY_MEMBERS[0];

  return (
    <Canvas
      shadows
      frameloop={paused ? 'never' : 'always'}
      dpr={OPTIMAL_DPR}
      gl={OPTIMAL_GL_CONFIG}
      camera={{ position: [7.4, 6.6, 7.6], fov: 40 }}
      className="w-full h-full touch-none"
      onPointerMissed={() => {
        if (selectedCategory) onSelectCategory(null);
      }}
    >
      <CanvasPerf />
      <color attach="background" args={['#cffafe']} />
      <fog attach="fog" args={['#cffafe', 13, 26]} />

      <SceneLighting mood="sunny" sparkles={true} />
      <ResponsiveFov desktopFov={42} mobileFov={55} />

      <group position={[0, -0.7, 0]}>
        {/* Sandy Beach Deck */}
        <RoundedBox args={[6.6, 0.35, 6.2]} radius={0.18} position={[0, -0.18, 0]} receiveShadow>
          <meshStandardMaterial color="#fde68a" roughness={0.85} />
        </RoundedBox>
        {/* Turquoise Pool Edge */}
        <RoundedBox args={[6.6, 0.22, 1.5]} radius={0.12} position={[0, -0.22, -2.6]} receiveShadow>
          <meshStandardMaterial color="#22d3ee" roughness={0.15} metalness={0.15} />
        </RoundedBox>

        {/* Real Kenney Trees along Resort Edge */}
        <Suspense fallback={null}>
          <GlbModel url="/models/city-suburban/tree-large.glb" position={[-2.5, 0, -2.0]} targetSize={2.2} />
          <GlbModel url="/models/city-suburban/tree-small.glb" position={[2.6, 0, -1.9]} targetSize={1.55} />
        </Suspense>

        {/* STATION 1: ✈️ DU LỊCH & NGHỈ DƯỠNG */}
        <RoomStation
          position={[-1.9, 0, -0.45]}
          labelPosition={[0, 2.2, 0]}
          emoji="✈️"
          label="Du lịch & Nghỉ dưỡng"
          amount={totals.trip}
          accentColor="#06b6d4"
          isSelected={selectedCategory === 'travel_trip'}
          onSelect={() => onSelectCategory('travel_trip')}
        >
          <Suspense fallback={null}>
            <GlbModel url="/models/city-commercial/parasol.glb" position={[0, 0, -0.2]} targetSize={1.75} />
            <GlbModel url="/models/holiday/present-a.glb" position={[-0.35, 0, 0.45]} targetSize={0.58} />
            <GlbModel url="/models/holiday/present-b.glb" position={[0.32, 0, 0.48]} targetSize={0.5} />
          </Suspense>

          <Float speed={2.5} floatIntensity={0.22} rotationIntensity={0.15}>
            <group position={[0.1, 2.15, 0.1]} rotation={[0, 0.5, 0.08]}>
              <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
                <capsuleGeometry args={[0.1, 0.46, 8, 12]} />
                <meshStandardMaterial color="#ffffff" roughness={0.25} metalness={0.2} />
              </mesh>
              <RoundedBox args={[0.18, 0.04, 0.72]} radius={0.02} position={[0.02, 0, 0]} castShadow>
                <meshStandardMaterial color="#0284c7" roughness={0.3} />
              </RoundedBox>
              <RoundedBox args={[0.12, 0.18, 0.04]} radius={0.01} position={[-0.24, 0.1, 0]} castShadow>
                <meshStandardMaterial color="#0284c7" roughness={0.3} />
              </RoundedBox>
            </group>
          </Float>
        </RoomStation>

        {/* STATION 2: 🎉 CẢ NHÀ ĐI ĂN & VUI CHƠI */}
        <RoomStation
          position={[1.9, 0, -0.45]}
          labelPosition={[0, 2.05, 0]}
          emoji="🎉"
          label="Cả nhà đi ăn & Vui chơi"
          amount={totals.dining}
          accentColor="#f97316"
          isSelected={selectedCategory === 'travel_dining'}
          onSelect={() => onSelectCategory('travel_dining')}
        >
          <Suspense fallback={null}>
            <GlbModel url="/models/furniture/dining-table.glb" position={[0, 0, 0]} targetSize={1.4} />
            <GlbModel url="/models/furniture/chair.glb" position={[-0.72, 0, 0]} rotation={[0, Math.PI / 2, 0]} targetSize={0.8} />
            <GlbModel url="/models/furniture/chair.glb" position={[0.72, 0, 0]} rotation={[0, -Math.PI / 2, 0]} targetSize={0.8} />
          </Suspense>

          <Float speed={2.2} floatIntensity={0.2} rotationIntensity={0}>
            <mesh position={[-0.45, 1.55, -0.3]} castShadow>
              <sphereGeometry args={[0.18, 16, 16]} />
              <meshStandardMaterial color="#f43f5e" roughness={0.25} />
            </mesh>
            <mesh position={[0.45, 1.68, -0.3]} castShadow>
              <sphereGeometry args={[0.16, 16, 16]} />
              <meshStandardMaterial color="#a855f7" roughness={0.25} />
            </mesh>
          </Float>
        </RoomStation>

        {/* STATION 3: 🍻 NHẬU & GẶP BẠN BÈ */}
        <RoomStation
          position={[-1.55, 0, 1.85]}
          labelPosition={[0, 1.65, 0]}
          emoji="🍻"
          label="Nhậu & Bạn bè"
          amount={totals.friends}
          accentColor="#8b5cf6"
          isSelected={selectedCategory === 'friends_hangout'}
          onSelect={() => onSelectCategory('friends_hangout')}
        >
          {/* Pub / Cafe Round Table */}
          <mesh position={[0, 0.42, 0]} castShadow>
            <cylinderGeometry args={[0.07, 0.14, 0.84, 14]} />
            <meshStandardMaterial color="#475569" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.86, 0]} castShadow>
            <cylinderGeometry args={[0.56, 0.56, 0.08, 24]} />
            <meshStandardMaterial color="#a855f7" roughness={0.45} />
          </mesh>
          {/* Two Golden Beer Mugs with White Foam */}
          {[-0.18, 0.18].map((x, idx) => (
            <group key={idx} position={[x, 1.04, idx === 0 ? 0.06 : -0.06]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.085, 0.075, 0.26, 16]} />
                <meshStandardMaterial color="#f59e0b" roughness={0.25} />
              </mesh>
              <mesh position={[0, 0.15, 0]}>
                <sphereGeometry args={[0.088, 14, 14]} />
                <meshStandardMaterial color="#ffffff" roughness={0.9} />
              </mesh>
            </group>
          ))}
        </RoomStation>

        {/* Active Family Member */}
        <ChibiCharacter
          member={activeMemberObj}
          isSelected={true}
          position={[1.35, 0.04, 1.75]}
          rotation={[0, -0.35, 0]}
          scale={0.88}
        />

        <ContactShadows frames={1} position={[0, 0.01, 0]} opacity={0.28} scale={11} blur={2} far={4} />
      </group>

      <OrbitControls
        enablePan={false}
        minDistance={4.8}
        maxDistance={11.5}
        minPolarAngle={Math.PI / 5}
        maxPolarAngle={Math.PI / 2.3}
      />
    </Canvas>
  );
}
