import { useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, Float, OrbitControls, RoundedBox } from '@react-three/drei';
import {
  FAMILY_MEMBERS,
  type MemberFilter,
  type Transaction,
} from '../../../types/finance';
import { ChibiCharacter } from '../ChibiCharacter';
import { RoomStation } from './RoomStation';

interface TravelRoom3DProps {
  activeMember: MemberFilter;
  selectedCategory: string | null;
  transactions: Transaction[];
  onSelectCategory: (cat: string | null) => void;
}

export function TravelRoom3D({
  activeMember,
  selectedCategory,
  transactions,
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
    };
  }, [transactions, activeMember]);

  const activeMemberObj =
    activeMember === 'all'
      ? FAMILY_MEMBERS[0]
      : FAMILY_MEMBERS.find((m) => m.id === activeMember) ?? FAMILY_MEMBERS[0];

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [5.6, 5.2, 5.9], fov: 40 }}
      className="w-full h-full touch-none"
      onPointerMissed={() => {
        if (selectedCategory) onSelectCategory(null);
      }}
    >
      <color attach="background" args={['#cffafe']} />
      <fog attach="fog" args={['#cffafe', 12, 25]} />

      <hemisphereLight args={['#ffffff', '#fde68a', 1.2]} />
      <directionalLight
        position={[7, 10, 6]}
        intensity={1.4}
        color="#fffbeb"
        castShadow
        shadow-mapSize={[1024, 1024]}
      />

      <group position={[0, -0.7, 0]}>
        {/* Tropical Sandy Beach Deck */}
        <RoundedBox args={[6.6, 0.35, 6.2]} radius={0.18} position={[0, -0.18, 0]} receiveShadow>
          <meshStandardMaterial color="#fde68a" roughness={0.85} />
        </RoundedBox>
        {/* Turquoise Water Pool Edge */}
        <RoundedBox args={[6.6, 0.22, 1.5]} radius={0.12} position={[0, -0.22, -2.6]} receiveShadow>
          <meshStandardMaterial color="#22d3ee" roughness={0.2} metalness={0.1} />
        </RoundedBox>

        {/* Palm Tree */}
        <group position={[-2.5, 0, -2.0]}>
          <mesh position={[0, 1.1, 0]} rotation={[0, 0, -0.12]} castShadow>
            <cylinderGeometry args={[0.1, 0.16, 2.2, 10]} />
            <meshStandardMaterial color="#92400e" roughness={0.9} />
          </mesh>
          {[0, 1.25, 2.5, 3.75, 5.0].map((angle) => (
            <mesh
              key={angle}
              position={[0.14, 2.15, 0]}
              rotation={[0.45, angle, 0.5]}
              castShadow
            >
              <coneGeometry args={[0.25, 1.15, 5]} />
              <meshStandardMaterial color="#22c55e" roughness={0.7} />
            </mesh>
          ))}
        </group>

        {/* STATION 1: ✈️ DU LỊCH & NGHỈ DƯỠNG */}
        <RoomStation
          position={[-1.55, 0, 0.2]}
          labelPosition={[0, 2.15, 0]}
          emoji="✈️"
          label="Du lịch & Nghỉ dưỡng"
          amount={totals.trip}
          accentColor="#06b6d4"
          isSelected={selectedCategory === 'travel_trip'}
          onSelect={() => onSelectCategory('travel_trip')}
        >
          {/* Beach Umbrella */}
          <mesh position={[0, 0.85, -0.2]} castShadow>
            <cylinderGeometry args={[0.04, 0.04, 1.7, 10]} />
            <meshStandardMaterial color="#e2e8f0" />
          </mesh>
          <mesh position={[0, 1.65, -0.2]} castShadow>
            <coneGeometry args={[0.92, 0.42, 8]} />
            <meshStandardMaterial color="#06b6d4" roughness={0.5} />
          </mesh>

          {/* Cute Travel Suitcases */}
          <RoundedBox args={[0.54, 0.68, 0.28]} radius={0.06} position={[-0.3, 0.35, 0.35]} castShadow>
            <meshStandardMaterial color="#f43f5e" roughness={0.4} />
          </RoundedBox>
          <RoundedBox args={[0.42, 0.52, 0.24]} radius={0.05} position={[0.28, 0.27, 0.4]} rotation={[0, -0.25, 0]} castShadow>
            <meshStandardMaterial color="#38bdf8" roughness={0.4} />
          </RoundedBox>

          {/* Floating Mini Airplane */}
          <Float speed={2.5} floatIntensity={0.22} rotationIntensity={0.15}>
            <group position={[0.1, 2.15, 0.1]} rotation={[0, 0.5, 0.08]}>
              <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
                <capsuleGeometry args={[0.1, 0.46, 8, 12]} />
                <meshStandardMaterial color="#ffffff" roughness={0.3} />
              </mesh>
              <RoundedBox args={[0.18, 0.04, 0.72]} radius={0.02} position={[0.02, 0, 0]} castShadow>
                <meshStandardMaterial color="#0284c7" roughness={0.35} />
              </RoundedBox>
              <RoundedBox args={[0.12, 0.18, 0.04]} radius={0.01} position={[-0.24, 0.1, 0]} castShadow>
                <meshStandardMaterial color="#0284c7" roughness={0.35} />
              </RoundedBox>
            </group>
          </Float>
        </RoomStation>

        {/* STATION 2: 🎉 GIA ĐÌNH ĐI ĂN NGOÀI & VUI CHƠI */}
        <RoomStation
          position={[1.65, 0, 0.2]}
          labelPosition={[0, 2.0, 0]}
          emoji="🎉"
          label="Đi ăn ngoài & Vui chơi"
          amount={totals.dining}
          accentColor="#f97316"
          isSelected={selectedCategory === 'travel_dining'}
          onSelect={() => onSelectCategory('travel_dining')}
        >
          {/* Outdoor Restaurant / Picnic Table */}
          <RoundedBox args={[1.35, 0.1, 0.92]} radius={0.05} position={[0, 0.68, 0]} castShadow>
            <meshStandardMaterial color="#fb923c" roughness={0.55} />
          </RoundedBox>
          <RoundedBox args={[1.35, 0.08, 0.26]} radius={0.03} position={[0, 0.36, 0.68]} castShadow>
            <meshStandardMaterial color="#fdba74" roughness={0.6} />
          </RoundedBox>
          <RoundedBox args={[1.35, 0.08, 0.26]} radius={0.03} position={[0, 0.36, -0.68]} castShadow>
            <meshStandardMaterial color="#fdba74" roughness={0.6} />
          </RoundedBox>

          {/* Party Pizza / Cake & Drinks on Table */}
          <mesh position={[0, 0.76, 0]} castShadow>
            <cylinderGeometry args={[0.26, 0.26, 0.06, 20]} />
            <meshStandardMaterial color="#facc15" roughness={0.5} />
          </mesh>
          <mesh position={[-0.38, 0.84, 0.15]} castShadow>
            <cylinderGeometry args={[0.07, 0.05, 0.22, 12]} />
            <meshStandardMaterial color="#f43f5e" />
          </mesh>
          <mesh position={[0.38, 0.84, -0.12]} castShadow>
            <cylinderGeometry args={[0.07, 0.05, 0.22, 12]} />
            <meshStandardMaterial color="#38bdf8" />
          </mesh>

          {/* Festive Floating Balloons */}
          <Float speed={2.2} floatIntensity={0.2} rotationIntensity={0}>
            <mesh position={[-0.45, 1.55, -0.3]} castShadow>
              <sphereGeometry args={[0.18, 16, 16]} />
              <meshStandardMaterial color="#f43f5e" roughness={0.3} />
            </mesh>
            <mesh position={[0.45, 1.68, -0.3]} castShadow>
              <sphereGeometry args={[0.16, 16, 16]} />
              <meshStandardMaterial color="#a855f7" roughness={0.3} />
            </mesh>
          </Float>
        </RoomStation>

        {/* Active Family Member enjoying vacation */}
        <ChibiCharacter
          member={activeMemberObj}
          isSelected={true}
          position={[0.05, 0.04, 1.85]}
          rotation={[0, 0, 0]}
          scale={0.88}
        />

        <ContactShadows position={[0, 0.01, 0]} opacity={0.28} scale={11} blur={2} far={4} />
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
