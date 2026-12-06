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
import { CinemaScreenGlow3D, SteamWisps3D } from './RoomMicroEffects3D';

const DAILY_CAMERA_POS: [number, number, number] = [8.2, 7.2, 8.4];

interface DailyRoom3DProps {
  activeMember: MemberFilter;
  selectedCategory: string | null;
  transactions: Transaction[];
  ecoMode?: boolean;
  onSelectCategory: (cat: string | null) => void;
}

export function DailyRoom3D({
  activeMember,
  selectedCategory,
  transactions,
  ecoMode = false,
  onSelectCategory,
}: DailyRoom3DProps) {
  const totals = useMemo(() => {
    const filtered = transactions.filter(
      (t) =>
        resolveTransactionZone(t) === 'daily' &&
        (activeMember === 'all' || t.member_id === activeMember)
    );
    return {
      meals: filtered.filter((t) => t.category === 'daily_meals').reduce((s, t) => s + t.amount, 0),
      entertainment: filtered
        .filter((t) => t.category === 'daily_entertainment')
        .reduce((s, t) => s + t.amount, 0),
      friends: filtered
        .filter((t) => t.category === 'friends_hangout')
        .reduce((s, t) => s + t.amount, 0),
      dining: filtered
        .filter((t) => t.category === 'travel_dining')
        .reduce((s, t) => s + t.amount, 0),
      health: filtered
        .filter((t) => t.category === 'health_care')
        .reduce((s, t) => s + t.amount, 0),
    };
  }, [transactions, activeMember]);

  const activeMemberObj =
    activeMember === 'all' || activeMember === 'family'
      ? FAMILY_MEMBERS[0]
      : FAMILY_MEMBERS.find((m) => m.id === activeMember) ?? FAMILY_MEMBERS[0];

  return (
    <>
      <color attach="background" args={['#ede9fe']} />
      <fog attach="fog" args={['#ede9fe', 13, 26]} />

      <SceneLighting mood="warm" sparkles={true} ecoMode={ecoMode} sceneKey="daily" />
      <ResponsiveFov desktopFov={42} mobileFov={55} />

      <group position={[0, -0.75, 0]}>
        {/* Cozy Cafe & Lounge Deck */}
        <RoundedBox args={[7.2, 0.32, 6.8]} radius={0.16} position={[0, -0.16, 0]} receiveShadow>
          <meshStandardMaterial color="#f5e6d3" roughness={0.78} />
        </RoundedBox>
        <RoundedBox args={[7.2, 3.0, 0.24]} radius={0.08} position={[0, 1.45, -3.3]} receiveShadow>
          <meshStandardMaterial color="#faf5ff" roughness={0.8} />
        </RoundedBox>
        <RoundedBox args={[0.24, 3.0, 6.8]} radius={0.08} position={[-3.5, 1.45, 0]} receiveShadow>
          <meshStandardMaterial color="#f3e8ff" roughness={0.8} />
        </RoundedBox>

        <Suspense fallback={null}>
          <GlbModel url="/models/furniture/rug.glb" position={[0, 0.01, 0.2]} targetSize={2.4} />
          <GlbModel url="/models/furniture/potted-plant.glb" position={[-2.9, 0, 2.6]} targetSize={0.9} />
        </Suspense>

        {/* STATION 1: ☕ ĂN UỐNG HẰNG NGÀY (Máy cafe + Tô phở + Ly trà sữa trân châu 3D) */}
        {isCategoryForMember('daily_meals', activeMember) && (
          <RoomStation
            position={[-2.0, 0, -1.6]}
            labelPosition={[0, 2.05, 0]}
            emoji="☕"
            label="Ăn uống hằng ngày"
            amount={totals.meals}
            accentColor="#d97706"
            isSelected={selectedCategory === 'daily_meals'}
            onSelect={() => onSelectCategory('daily_meals')}
          >
            <Suspense fallback={null}>
              <GlbModel url="/models/furniture/dining-table.glb" position={[0, 0, 0]} targetSize={1.25} />
              <GlbModel url="/models/furniture/coffee-machine.glb" position={[-0.28, 0.68, -0.14]} targetSize={0.5} />
            </Suspense>
            {/* Steaming Pho / Rice Bowl on table */}
            <group position={[0.18, 0.72, 0.1]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.18, 0.11, 0.13, 18]} />
                <meshStandardMaterial color="#ffffff" roughness={0.3} />
              </mesh>
              <mesh position={[0, 0.055, 0]}>
                <cylinderGeometry args={[0.16, 0.16, 0.02, 18]} />
                <meshStandardMaterial color="#f59e0b" roughness={0.4} />
              </mesh>
              <SteamWisps3D position={[0, 0.1, 0]} ecoMode={ecoMode} scale={0.85} />
            </group>
            {/* Floating Iced Milk Tea Cup with Straw */}
            <Float speed={2.5} floatIntensity={0.16} rotationIntensity={0.2}>
              <group position={[0.32, 1.28, -0.05]}>
                <mesh castShadow>
                  <cylinderGeometry args={[0.11, 0.085, 0.24, 16]} />
                  <meshStandardMaterial color="#d97706" roughness={0.25} />
                </mesh>
                <mesh position={[0, 0.12, 0]}>
                  <sphereGeometry args={[0.105, 14, 14]} />
                  <meshStandardMaterial color="#fef3c7" roughness={0.5} />
                </mesh>
                <mesh position={[0.02, 0.24, 0]} rotation={[0, 0, -0.15]}>
                  <cylinderGeometry args={[0.016, 0.016, 0.22, 8]} />
                  <meshStandardMaterial color="#f43f5e" roughness={0.3} />
                </mesh>
              </group>
            </Float>
          </RoomStation>
        )}

        {/* STATION 2: 🎬 GIẢI TRÍ HẰNG NGÀY (Rạp phim mini + Bắp rang bơ + Bóng thể thao) */}
        {isCategoryForMember('daily_entertainment', activeMember) && (
          <RoomStation
            position={[2.0, 0, -1.6]}
            labelPosition={[0, 2.05, 0]}
            emoji="🎬"
            label="Giải trí hằng ngày"
            amount={totals.entertainment}
            accentColor="#8b5cf6"
            isSelected={selectedCategory === 'daily_entertainment'}
            onSelect={() => onSelectCategory('daily_entertainment')}
          >
            <RoundedBox args={[1.38, 0.88, 0.12]} radius={0.05} position={[0, 0.94, -0.32]} castShadow>
              <meshStandardMaterial color="#1e1b4b" roughness={0.3} />
            </RoundedBox>
            <CinemaScreenGlow3D position={[0, 0.94, -0.24]} size={[1.22, 0.7, 0.03]} ecoMode={ecoMode} />
            <RoundedBox args={[0.96, 0.42, 0.48]} radius={0.08} position={[-0.08, 0.21, 0.34]} castShadow>
              <meshStandardMaterial color="#7c3aed" roughness={0.65} />
            </RoundedBox>
            {/* Popcorn Bucket */}
            <group position={[0.52, 0.2, 0.34]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.14, 0.1, 0.28, 12]} />
                <meshStandardMaterial color="#ef4444" roughness={0.4} />
              </mesh>
              <mesh position={[0, 0.17, 0]}>
                <dodecahedronGeometry args={[0.12, 0]} />
                <meshStandardMaterial color="#fef08a" roughness={0.8} />
              </mesh>
            </group>
            {/* Sports Ball */}
            <mesh position={[-0.65, 0.16, 0.48]} castShadow>
              <sphereGeometry args={[0.15, 16, 16]} />
              <meshStandardMaterial color="#f97316" roughness={0.55} />
            </mesh>
          </RoomStation>
        )}

        {/* STATION 3: 🍻 NHẬU & BẠN BÈ */}
        {isCategoryForMember('friends_hangout', activeMember) && (
          <RoomStation
            position={[-2.15, 0, 1.65]}
            labelPosition={[0, 1.75, 0]}
            emoji="🍻"
            label="Nhậu & Bạn bè"
            amount={totals.friends}
            accentColor="#7c3aed"
            isSelected={selectedCategory === 'friends_hangout'}
            onSelect={() => onSelectCategory('friends_hangout')}
          >
            <mesh position={[0, 0.42, 0]} castShadow>
              <cylinderGeometry args={[0.07, 0.14, 0.84, 14]} />
              <meshStandardMaterial color="#475569" roughness={0.6} />
            </mesh>
            <mesh position={[0, 0.86, 0]} castShadow>
              <cylinderGeometry args={[0.54, 0.54, 0.08, 24]} />
              <meshStandardMaterial color="#a855f7" roughness={0.45} />
            </mesh>
            {[-0.17, 0.17].map((x, idx) => (
              <group key={idx} position={[x, 1.04, idx === 0 ? 0.05 : -0.05]}>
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
        )}

        {/* STATION 4: 🎉 ĐI ĂN NGOÀI & VUI CHƠI */}
        {isCategoryForMember('travel_dining', activeMember) && (
          <RoomStation
            position={[0.15, 0, 1.9]}
            labelPosition={[0, 1.95, 0]}
            emoji="🎉"
            label="Đi ăn ngoài & Vui chơi"
            amount={totals.dining}
            accentColor="#f97316"
            isSelected={selectedCategory === 'travel_dining'}
            onSelect={() => onSelectCategory('travel_dining')}
          >
            <Suspense fallback={null}>
              <GlbModel url="/models/furniture/dining-table.glb" position={[0, 0, 0]} targetSize={1.2} />
              <GlbModel url="/models/furniture/chair.glb" position={[-0.65, 0, 0]} rotation={[0, Math.PI / 2, 0]} targetSize={0.72} />
              <GlbModel url="/models/furniture/chair.glb" position={[0.65, 0, 0]} rotation={[0, -Math.PI / 2, 0]} targetSize={0.72} />
            </Suspense>
            <Float speed={2.2} floatIntensity={0.18} rotationIntensity={0}>
              <mesh position={[-0.35, 1.45, -0.25]} castShadow>
                <sphereGeometry args={[0.15, 16, 16]} />
                <meshStandardMaterial color="#f43f5e" roughness={0.25} />
              </mesh>
              <mesh position={[0.35, 1.55, -0.25]} castShadow>
                <sphereGeometry args={[0.14, 16, 16]} />
                <meshStandardMaterial color="#f97316" roughness={0.25} />
              </mesh>
            </Float>
          </RoomStation>
        )}

        {/* STATION 5: 🩺 SỨC KHỎE & Y TẾ (Hộp y tế + Lọ Vitamin cam + Viên thuốc cute) */}
        {isCategoryForMember('health_care', activeMember) && (
          <RoomStation
            position={[2.3, 0, 1.55]}
            labelPosition={[0, 1.85, 0]}
            emoji="🩺"
            label="Sức khỏe & Y tế"
            amount={totals.health}
            accentColor="#14b8a6"
            isSelected={selectedCategory === 'health_care'}
            onSelect={() => onSelectCategory('health_care')}
          >
            <RoundedBox args={[0.94, 0.62, 0.56]} radius={0.08} position={[0, 0.31, 0]} castShadow>
              <meshStandardMaterial color="#ffffff" roughness={0.4} />
            </RoundedBox>
            <RoundedBox args={[0.36, 0.1, 0.08]} radius={0.02} position={[0, 0.34, 0.28]}>
              <meshStandardMaterial color="#14b8a6" emissive="#14b8a6" emissiveIntensity={0.35} />
            </RoundedBox>
            <RoundedBox args={[0.1, 0.36, 0.08]} radius={0.02} position={[0, 0.34, 0.28]}>
              <meshStandardMaterial color="#14b8a6" emissive="#14b8a6" emissiveIntensity={0.35} />
            </RoundedBox>
            {/* Vitamin Bottle */}
            <mesh position={[0.25, 0.78, -0.04]} castShadow>
              <cylinderGeometry args={[0.11, 0.11, 0.3, 16]} />
              <meshStandardMaterial color="#fb923c" roughness={0.3} />
            </mesh>
            <mesh position={[0.25, 0.96, -0.04]}>
              <cylinderGeometry args={[0.12, 0.12, 0.06, 16]} />
              <meshStandardMaterial color="#ffffff" roughness={0.4} />
            </mesh>
            {/* Floating Capsule Pill */}
            <Float speed={2.5} floatIntensity={0.14} rotationIntensity={0.5}>
              <mesh position={[-0.22, 0.98, 0.05]} rotation={[0.4, 0.2, 0.7]} castShadow>
                <capsuleGeometry args={[0.075, 0.14, 8, 12]} />
                <meshStandardMaterial color="#2dd4bf" emissive="#14b8a6" emissiveIntensity={0.25} roughness={0.25} />
              </mesh>
            </Float>
          </RoomStation>
        )}

        <ChibiCharacter
          member={activeMemberObj}
          isSelected={true}
          position={[0, 0.04, 0.05]}
          rotation={[0, 0.2, 0]}
          scale={0.86}
        />

        <ContactShadows frames={1} position={[0, 0.01, 0]} opacity={0.3} scale={11} blur={2} far={4} />
      </group>

      <RoomCameraRig cameraPos={DAILY_CAMERA_POS} minDistance={5} maxDistance={12} />
    </>
  );
}
