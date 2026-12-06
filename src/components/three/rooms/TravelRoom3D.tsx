import { Suspense, useMemo } from 'react';
import { ContactShadows, Float, RoundedBox } from '@react-three/drei';
import {
  FAMILY_MEMBERS,
  isCategoryForMember,
  resolveTransactionZone,
  type MemberFilter,
  type Transaction,
} from '../../../types/finance';
import { ChibiCharacter } from '../ChibiCharacter';
import { GlbModel } from '../GlbModel';
import { SceneLighting } from '../SceneLighting';
import { ResponsiveFov } from '../ResponsiveFov';
import { RoomCameraRig, RoomStation } from './RoomStation';

const TRAVEL_CAMERA_POS: [number, number, number] = [7.4, 6.6, 7.6];

interface TravelRoom3DProps {
  activeMember: MemberFilter;
  selectedCategory: string | null;
  transactions: Transaction[];
  ecoMode?: boolean;
  onSelectCategory: (cat: string | null) => void;
}

export function TravelRoom3D({
  activeMember,
  selectedCategory,
  transactions,
  ecoMode = false,
  onSelectCategory,
}: TravelRoom3DProps) {
  const totals = useMemo(() => {
    const filtered = transactions.filter(
      (t) =>
        resolveTransactionZone(t) === 'travel' &&
        (activeMember === 'all' || t.member_id === activeMember)
    );
    return {
      transport: filtered
        .filter((t) => t.category === 'travel_transport')
        .reduce((s, t) => s + t.amount, 0),
      hotel: filtered
        .filter((t) => t.category === 'travel_hotel')
        .reduce((s, t) => s + t.amount, 0),
      trip: filtered
        .filter((t) => t.category === 'travel_trip')
        .reduce((s, t) => s + t.amount, 0),
    };
  }, [transactions, activeMember]);

  const activeMemberObj =
    activeMember === 'all' || activeMember === 'family'
      ? FAMILY_MEMBERS[0]
      : FAMILY_MEMBERS.find((m) => m.id === activeMember) ?? FAMILY_MEMBERS[0];

  return (
    <>
      <color attach="background" args={['#cffafe']} />
      <fog attach="fog" args={['#cffafe', 13, 26]} />

      <SceneLighting mood="sunny" sparkles={true} ecoMode={ecoMode} sceneKey="travel" />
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

        {/* STATION 1: ✈️ VÉ MÁY BAY & DI CHUYỂN (Vali kéo pastel + Hộ chiếu + Máy bay 3D) */}
        {isCategoryForMember('travel_transport', activeMember) && (
          <RoomStation
            position={[-1.9, 0, -0.45]}
            labelPosition={[0, 2.25, 0]}
            emoji="✈️"
            label="Vé máy bay & Di chuyển"
            amount={totals.transport}
            accentColor="#0284c7"
            isSelected={selectedCategory === 'travel_transport'}
            onSelect={() => onSelectCategory('travel_transport')}
          >
            <Suspense fallback={null}>
              <GlbModel url="/models/city-commercial/parasol.glb" position={[-0.25, 0, -0.25]} targetSize={1.7} />
            </Suspense>

            {/* Rolling Pastel Suitcases */}
            <RoundedBox args={[0.42, 0.62, 0.24]} radius={0.05} position={[0.34, 0.31, 0.32]} rotation={[0, -0.3, 0]} castShadow>
              <meshStandardMaterial color="#38bdf8" roughness={0.35} />
            </RoundedBox>
            <RoundedBox args={[0.34, 0.48, 0.22]} radius={0.04} position={[-0.18, 0.24, 0.46]} rotation={[0, 0.25, 0]} castShadow>
              <meshStandardMaterial color="#fb7185" roughness={0.35} />
            </RoundedBox>
            {/* Passport */}
            <RoundedBox args={[0.2, 0.03, 0.28]} radius={0.01} position={[0.34, 0.64, 0.32]} rotation={[0, -0.3, 0]}>
              <meshStandardMaterial color="#1d4ed8" roughness={0.4} />
            </RoundedBox>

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
        )}

        {/* STATION 2: 🏨 KHÁCH SẠN & RESORT (Villa mái ngói + Hồ bơi xanh + Ghế tắm nắng) */}
        {isCategoryForMember('travel_hotel', activeMember) && (
          <RoomStation
            position={[1.9, 0, -0.45]}
            labelPosition={[0, 2.15, 0]}
            emoji="🏨"
            label="Khách sạn & Resort"
            amount={totals.hotel}
            accentColor="#0891b2"
            isSelected={selectedCategory === 'travel_hotel'}
            onSelect={() => onSelectCategory('travel_hotel')}
          >
            {/* Tropical Resort Villa */}
            <RoundedBox args={[1.38, 1.12, 0.96]} radius={0.08} position={[0, 0.56, -0.32]} castShadow>
              <meshStandardMaterial color="#fffbeb" roughness={0.5} />
            </RoundedBox>
            <mesh position={[0, 1.38, -0.32]} rotation={[0, Math.PI / 4, 0]} castShadow>
              <coneGeometry args={[1.18, 0.56, 4]} />
              <meshStandardMaterial color="#f97316" roughness={0.5} />
            </mesh>
            <mesh position={[-0.32, 0.66, 0.18]}>
              <boxGeometry args={[0.3, 0.34, 0.04]} />
              <meshStandardMaterial color="#bae6fd" emissive="#38bdf8" emissiveIntensity={0.5} />
            </mesh>
            <mesh position={[0.32, 0.66, 0.18]}>
              <boxGeometry args={[0.3, 0.34, 0.04]} />
              <meshStandardMaterial color="#bae6fd" emissive="#38bdf8" emissiveIntensity={0.5} />
            </mesh>
            {/* Mini Glowing Pool + Sun Lounger */}
            <RoundedBox args={[1.25, 0.08, 0.62]} radius={0.04} position={[0, 0.04, 0.62]}>
              <meshStandardMaterial color="#06b6d4" emissive="#22d3ee" emissiveIntensity={0.45} roughness={0.15} />
            </RoundedBox>
            <RoundedBox args={[0.26, 0.12, 0.52]} radius={0.03} position={[0.78, 0.08, 0.62]} castShadow>
              <meshStandardMaterial color="#f43f5e" roughness={0.55} />
            </RoundedBox>
          </RoomStation>
        )}

        {/* STATION 3: 🏖️ ĂN CHƠI & CHI PHÍ CHUYẾN ĐI (Máy ảnh 3D + Dừa tươi + Sao biển) */}
        {isCategoryForMember('travel_trip', activeMember) && (
          <RoomStation
            position={[-1.55, 0, 1.85]}
            labelPosition={[0, 1.85, 0]}
            emoji="🏖️"
            label="Chi phí chuyến đi"
            amount={totals.trip}
            accentColor="#06b6d4"
            isSelected={selectedCategory === 'travel_trip'}
            onSelect={() => onSelectCategory('travel_trip')}
          >
            <Suspense fallback={null}>
              <GlbModel url="/models/furniture/dining-table.glb" position={[0, 0, 0]} targetSize={1.15} />
              <GlbModel url="/models/furniture/chair.glb" position={[-0.65, 0, 0]} rotation={[0, Math.PI / 2, 0]} targetSize={0.7} />
              <GlbModel url="/models/furniture/chair.glb" position={[0.65, 0, 0]} rotation={[0, -Math.PI / 2, 0]} targetSize={0.7} />
            </Suspense>
            {/* Fresh Coconut Drink with Straw */}
            <group position={[0.22, 0.72, 0.05]}>
              <mesh castShadow>
                <sphereGeometry args={[0.13, 14, 14]} />
                <meshStandardMaterial color="#22c55e" roughness={0.6} />
              </mesh>
              <mesh position={[0.04, 0.15, 0]} rotation={[0, 0, -0.25]}>
                <cylinderGeometry args={[0.014, 0.014, 0.2, 8]} />
                <meshStandardMaterial color="#facc15" />
              </mesh>
            </group>
            {/* Floating 3D Travel Camera */}
            <Float speed={2.4} floatIntensity={0.14} rotationIntensity={0.2}>
              <group position={[-0.18, 1.18, 0.05]} rotation={[0, 0.35, 0]}>
                <RoundedBox args={[0.36, 0.24, 0.16]} radius={0.04} castShadow>
                  <meshStandardMaterial color="#1e293b" roughness={0.35} />
                </RoundedBox>
                <mesh position={[0, 0, 0.1]} rotation={[Math.PI / 2, 0, 0]}>
                  <cylinderGeometry args={[0.085, 0.085, 0.08, 16]} />
                  <meshStandardMaterial color="#38bdf8" metalness={0.7} roughness={0.15} />
                </mesh>
              </group>
            </Float>
          </RoomStation>
        )}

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

      <RoomCameraRig cameraPos={TRAVEL_CAMERA_POS} minDistance={4.8} maxDistance={11.5} />
    </>
  );
}
