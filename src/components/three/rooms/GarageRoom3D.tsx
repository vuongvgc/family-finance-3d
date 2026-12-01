import { Suspense, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { ContactShadows, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import {
  FAMILY_MEMBERS,
  type MemberFilter,
  type Transaction,
} from '../../../types/finance';
import { CuteCar, CuteMotorbike } from '../IslandModels';
import { ChibiCharacter } from '../ChibiCharacter';
import { GlbModel } from '../GlbModel';
import { SceneLighting } from '../SceneLighting';
import { ResponsiveFov } from '../ResponsiveFov';
import { RoomCameraRig, RoomStation } from './RoomStation';
import { playHornSound } from '../../../lib/soundEffects';

const GARAGE_CAMERA_POS: [number, number, number] = [7.5, 6.8, 7.8];

interface GarageRoom3DProps {
  vehicleType: 'car' | 'motorbike';
  activeMember: MemberFilter;
  selectedCategory: string | null;
  transactions: Transaction[];
  ecoMode?: boolean;
  onSelectCategory: (cat: string | null) => void;
}

function TurntableVehicle({ vehicleType }: { vehicleType: 'car' | 'motorbike' }) {
  const ref = useRef<THREE.Group>(null);
  const [headlightsOn, setHeadlightsOn] = useState(false);
  const honkUntil = useRef(0);

  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    const t = clock.getElapsedTime();
    g.rotation.y = Math.sin(t * 0.45) * 0.35 - 0.3;
    g.position.y =
      t < honkUntil.current ? 0.14 + Math.abs(Math.sin(t * 18)) * 0.08 : 0.14;
  });

  const handleHonk = () => {
    honkUntil.current = performance.now() / 1000 + 0.55;
    playHornSound();
    setHeadlightsOn(true);
    setTimeout(() => setHeadlightsOn(false), 550);
  };

  return (
    <group ref={ref} position={[0, 0.14, 0.25]}>
      {vehicleType === 'car' ? (
        <CuteCar position={[0, 0, 0]} isSelected={false} onSelect={handleHonk} />
      ) : (
        <group scale={1.35}>
          <CuteMotorbike position={[0, 0, 0]} isSelected={false} onSelect={handleHonk} />
        </group>
      )}

      {/* Flashing Headlight Beams when honked! */}
      {headlightsOn && (
        <group position={vehicleType === 'car' ? [0.95, 0.38, 0] : [0.65, 0.72, 0]}>
          <mesh position={[0, 0, vehicleType === 'car' ? 0.32 : 0]}>
            <sphereGeometry args={[0.18, 10, 10]} />
            <meshBasicMaterial color="#fef08a" transparent opacity={0.85} />
          </mesh>
          {vehicleType === 'car' && (
            <mesh position={[0, 0, -0.32]}>
              <sphereGeometry args={[0.18, 10, 10]} />
              <meshBasicMaterial color="#fef08a" transparent opacity={0.85} />
            </mesh>
          )}
        </group>
      )}
    </group>
  );
}

export function GarageRoom3D({
  vehicleType,
  activeMember,
  selectedCategory,
  transactions,
  ecoMode = false,
  onSelectCategory,
}: GarageRoom3DProps) {
  const fuelCat = vehicleType === 'car' ? 'car_fuel' : 'bike_fuel';
  const maintCat = vehicleType === 'car' ? 'car_maintenance' : 'bike_maintenance';
  const otherCat = vehicleType === 'car' ? 'car_other' : 'bike_other';

  const totals = useMemo(() => {
    const filtered = transactions.filter(
      (t) =>
        t.zone === vehicleType &&
        (activeMember === 'all' || t.member_id === activeMember)
    );
    return {
      fuel: filtered.filter((t) => t.category === fuelCat).reduce((s, t) => s + t.amount, 0),
      maint: filtered.filter((t) => t.category === maintCat).reduce((s, t) => s + t.amount, 0),
      other: filtered.filter((t) => t.category === otherCat).reduce((s, t) => s + t.amount, 0),
    };
  }, [transactions, vehicleType, activeMember, fuelCat, maintCat, otherCat]);

  const activeMemberObj =
    activeMember === 'all'
      ? FAMILY_MEMBERS[0] // Chồng in garage by default
      : FAMILY_MEMBERS.find((m) => m.id === activeMember) ?? FAMILY_MEMBERS[0];

  return (
    <>
      <color attach="background" args={['#e0f2fe']} />
      <fog attach="fog" args={['#e0f2fe', 13, 25]} />

      <SceneLighting mood="cool" sparkles={false} ecoMode={ecoMode} sceneKey={`garage-${vehicleType}`} />
      <ResponsiveFov desktopFov={40} mobileFov={54} />

      <group position={[0, -0.8, 0]}>
        {/* Modern Epoxy Garage Floor */}
        <RoundedBox args={[6.8, 0.3, 6.8]} radius={0.12} position={[0, -0.15, 0]} receiveShadow>
          <meshStandardMaterial color="#cbd5e1" roughness={0.55} />
        </RoundedBox>

        {/* Back & Left Garage Walls */}
        <RoundedBox args={[6.8, 3.1, 0.24]} radius={0.08} position={[0, 1.5, -3.3]} receiveShadow>
          <meshStandardMaterial color="#f1f5f9" roughness={0.75} />
        </RoundedBox>
        <RoundedBox args={[0.24, 3.1, 6.8]} radius={0.08} position={[-3.3, 1.5, 0]} receiveShadow>
          <meshStandardMaterial color="#e2e8f0" roughness={0.75} />
        </RoundedBox>

        {/* Accent Racing Stripe along Garage Wall */}
        <mesh position={[0, 0.85, -3.16]}>
          <boxGeometry args={[6.5, 0.16, 0.04]} />
          <meshStandardMaterial color={vehicleType === 'car' ? '#0ea5e9' : '#ef4444'} />
        </mesh>
        <mesh position={[-3.16, 0.85, 0]}>
          <boxGeometry args={[0.04, 0.16, 6.5]} />
          <meshStandardMaterial color={vehicleType === 'car' ? '#0ea5e9' : '#ef4444'} />
        </mesh>

        {/* Glowing Center Turntable Showcase */}
        <mesh position={[0, 0.06, 0.25]} receiveShadow>
          <cylinderGeometry args={[1.45, 1.55, 0.14, 36]} />
          <meshStandardMaterial color="#334155" roughness={0.4} metalness={0.3} />
        </mesh>
        <mesh position={[0, 0.135, 0.25]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.3, 1.4, 36]} />
          <meshStandardMaterial
            color={vehicleType === 'car' ? '#38bdf8' : '#fb7185'}
            emissive={vehicleType === 'car' ? '#0284c7' : '#e11d48'}
            emissiveIntensity={0.75}
          />
        </mesh>

        {/* Active Vehicle on Turntable */}
        <TurntableVehicle vehicleType={vehicleType} />

        {/* STATION 1: ⛽ TRỤ BƠM XĂNG */}
        <RoomStation
          position={[-2.0, 0, -1.75]}
          labelPosition={[0, 2.05, 0]}
          emoji="⛽"
          label={vehicleType === 'car' ? 'Đổ xăng ô tô' : 'Xăng xe máy'}
          amount={totals.fuel}
          accentColor="#0284c7"
          isSelected={selectedCategory === fuelCat}
          onSelect={() => onSelectCategory(fuelCat)}
        >
          {/* Fuel Pump Body */}
          <RoundedBox args={[0.72, 1.45, 0.52]} radius={0.08} position={[0, 0.74, 0]} castShadow>
            <meshStandardMaterial color="#ef4444" roughness={0.35} />
          </RoundedBox>
          {/* Digital Screen */}
          <RoundedBox args={[0.48, 0.34, 0.06]} radius={0.03} position={[0, 1.12, 0.26]}>
            <meshStandardMaterial color="#0f172a" emissive="#38bdf8" emissiveIntensity={0.45} />
          </RoundedBox>
          {/* White Front Panel */}
          <RoundedBox args={[0.52, 0.62, 0.05]} radius={0.04} position={[0, 0.52, 0.25]}>
            <meshStandardMaterial color="#f8fafc" roughness={0.4} />
          </RoundedBox>
          {/* Pump Nozzle Side */}
          <mesh position={[0.42, 0.92, 0]} castShadow>
            <cylinderGeometry args={[0.04, 0.04, 0.55, 10]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
        </RoomStation>

        {/* STATION 2: 🔧 TỦ ĐỒ NGHỀ & BẢO DƯỠNG */}
        <RoomStation
          position={[1.9, 0, -1.75]}
          labelPosition={[0, 1.9, 0]}
          emoji="🔧"
          label={vehicleType === 'car' ? 'Bảo dưỡng & Rửa xe' : 'Nhớt & Sửa xe'}
          amount={totals.maint}
          accentColor="#6366f1"
          isSelected={selectedCategory === maintCat}
          onSelect={() => onSelectCategory(maintCat)}
        >
          {/* Red Mechanic Tool Chest */}
          <RoundedBox args={[1.15, 0.92, 0.64]} radius={0.06} position={[0, 0.48, 0]} castShadow>
            <meshStandardMaterial color="#4f46e5" roughness={0.4} metalness={0.2} />
          </RoundedBox>
          {/* Drawers */}
          {[0.25, 0.5, 0.74].map((y) => (
            <RoundedBox key={y} args={[0.96, 0.16, 0.06]} radius={0.02} position={[0, y, 0.32]}>
              <meshStandardMaterial color="#e0e7ff" roughness={0.4} />
            </RoundedBox>
          ))}
          {/* Oil Can on top */}
          <RoundedBox args={[0.24, 0.34, 0.14]} radius={0.04} position={[-0.28, 1.12, 0]} castShadow>
            <meshStandardMaterial color="#f59e0b" roughness={0.35} />
          </RoundedBox>
          {/* Wash Bucket */}
          <mesh position={[0.32, 1.08, 0]} castShadow>
            <cylinderGeometry args={[0.16, 0.12, 0.26, 16]} />
            <meshStandardMaterial color="#38bdf8" roughness={0.4} />
          </mesh>
        </RoomStation>

        {/* STATION 3: 🅿️ BIỂN BÁO PARKING & PHÍ */}
        <RoomStation
          position={[-2.05, 0, 1.85]}
          labelPosition={[0, 2.0, 0]}
          emoji="🅿️"
          label={vehicleType === 'car' ? 'Gửi xe & Cầu đường' : 'Gửi xe & Khác'}
          amount={totals.other}
          accentColor="#0ea5e9"
          isSelected={selectedCategory === otherCat}
          onSelect={() => onSelectCategory(otherCat)}
        >
          {/* Ticket Kiosk */}
          <RoundedBox args={[0.42, 1.1, 0.38]} radius={0.06} position={[-0.25, 0.55, 0]} castShadow>
            <meshStandardMaterial color="#f59e0b" roughness={0.4} />
          </RoundedBox>
          {/* Parking Sign Pole */}
          <mesh position={[0.32, 0.75, 0]} castShadow>
            <cylinderGeometry args={[0.045, 0.045, 1.5, 12]} />
            <meshStandardMaterial color="#64748b" metalness={0.5} />
          </mesh>
          {/* Blue Sign Board */}
          <RoundedBox args={[0.56, 0.56, 0.08]} radius={0.08} position={[0.32, 1.48, 0]} castShadow>
            <meshStandardMaterial color="#0284c7" roughness={0.35} />
          </RoundedBox>
          <mesh position={[0.32, 1.48, 0.05]}>
            <boxGeometry args={[0.22, 0.3, 0.02]} />
            <meshStandardMaterial color="#ffffff" />
          </mesh>
        </RoomStation>

        {/* Decorative Real Kenney Garage Cones & Tire */}
        <Suspense fallback={null}>
          <GlbModel url="/models/car/cone.glb" position={[-2.6, 0, -0.3]} targetSize={0.5} />
          <GlbModel url="/models/car/cone.glb" position={[2.6, 0, -0.3]} targetSize={0.5} />
          <GlbModel url="/models/car/tire.glb" position={[2.5, 0, -2.5]} targetSize={0.62} />
        </Suspense>

        {/* Active Family Member standing in garage */}
        <ChibiCharacter
          member={activeMemberObj}
          isSelected={true}
          position={[2.0, 0.04, 1.75]}
          rotation={[0, -0.7, 0]}
          scale={0.85}
        />

        <ContactShadows frames={1} position={[0, 0.01, 0]} opacity={0.35} scale={11} blur={2} far={4} />
      </group>

      <RoomCameraRig cameraPos={GARAGE_CAMERA_POS} minDistance={5} maxDistance={11.5} />
    </>
  );
}
