import { Suspense, useLayoutEffect, useMemo, useRef } from 'react';
import { ContactShadows, Float, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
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

const HOME_CAMERA_POS: [number, number, number] = [8.8, 7.8, 9.0];
const STACK_COIN_GEO = new THREE.CylinderGeometry(0.12, 0.12, 0.055, 14);
const STACK_COIN_MAT = new THREE.MeshStandardMaterial({
  color: '#facc15',
  metalness: 0.75,
  roughness: 0.2,
});
const COIN_DUMMY = new THREE.Object3D();

function CoinStackInstanced({ count }: { count: number }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    for (let idx = 0; idx < count; idx++) {
      COIN_DUMMY.position.set((idx % 2) * 0.26 - 0.13, Math.floor(idx / 2) * 0.075, 0);
      COIN_DUMMY.updateMatrix();
      mesh.setMatrixAt(idx, COIN_DUMMY.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [count]);

  return (
    <instancedMesh
      ref={meshRef}
      args={[STACK_COIN_GEO, STACK_COIN_MAT, count]}
      position={[0.25, 0.05, 0.52]}
      castShadow
    />
  );
}

interface HomeRoom3DProps {
  activeMember: MemberFilter;
  selectedCategory: string | null;
  transactions: Transaction[];
  ecoMode?: boolean;
  onSelectCategory: (cat: string | null) => void;
}

export function HomeRoom3D({
  activeMember,
  selectedCategory,
  transactions,
  ecoMode = false,
  onSelectCategory,
}: HomeRoom3DProps) {
  const homeTx = useMemo(
    () =>
      transactions.filter(
        (t) =>
          resolveTransactionZone(t) === 'home' &&
          (activeMember === 'all' || t.member_id === activeMember)
      ),
    [transactions, activeMember]
  );

  const totals = useMemo(() => {
    const map = { food: 0, utilities: 0, savings: 0, debt: 0 };
    for (const t of homeTx) {
      if (t.category === 'food') map.food += t.amount;
      if (t.category === 'utilities') map.utilities += t.amount;
      if (t.category === 'savings') map.savings += t.amount;
      if (t.category === 'savings_withdraw') map.savings -= t.amount;
      if (t.category === 'debt') map.debt += t.amount;
    }
    return map;
  }, [homeTx]);

  const coinCount = Math.min(12, Math.max(2, Math.floor(totals.savings / 1_000_000) + 2));
  const activeMemberObj =
    activeMember === 'all' || activeMember === 'family'
      ? FAMILY_MEMBERS[1]
      : FAMILY_MEMBERS.find((m) => m.id === activeMember) ?? FAMILY_MEMBERS[0];

  return (
    <>
      <color attach="background" args={['#ffedd5']} />
      <fog attach="fog" args={['#ffedd5', 13, 25]} />

      <SceneLighting mood="warm" sparkles={true} ecoMode={ecoMode} sceneKey="home" />
      <ResponsiveFov desktopFov={42} mobileFov={54} />

      <group position={[0, -0.8, 0]}>
        {/* Wooden Room Floor */}
        <RoundedBox args={[6.6, 0.3, 6.6]} radius={0.12} position={[0, -0.15, 0]} receiveShadow>
          <meshStandardMaterial color="#f5d0a9" roughness={0.75} />
        </RoundedBox>

        {/* Back & Left Walls */}
        <RoundedBox args={[6.6, 3.1, 0.24]} radius={0.08} position={[0, 1.5, -3.2]} receiveShadow>
          <meshStandardMaterial color="#fff7ed" roughness={0.8} />
        </RoundedBox>
        <RoundedBox args={[0.24, 3.1, 6.6]} radius={0.08} position={[-3.2, 1.5, 0]} receiveShadow>
          <meshStandardMaterial color="#ffedd5" roughness={0.8} />
        </RoundedBox>

        {/* Sunlit Window */}
        <group position={[0, 1.85, -3.05]}>
          <RoundedBox args={[1.6, 1.15, 0.08]} radius={0.05}>
            <meshStandardMaterial color="#fb923c" roughness={0.5} />
          </RoundedBox>
          <mesh position={[0, 0, 0.03]}>
            <boxGeometry args={[1.4, 0.95, 0.04]} />
            <meshStandardMaterial color="#bae6fd" emissive="#7dd3fc" emissiveIntensity={0.45} />
          </mesh>
        </group>

        {/* Cozy Kenney Rug & Potted Plant */}
        <Suspense fallback={null}>
          <GlbModel url="/models/furniture/rug.glb" position={[0, 0.01, 0.35]} targetSize={2.4} />
          <GlbModel url="/models/furniture/potted-plant.glb" position={[-2.6, 0, 2.5]} targetSize={0.95} />
        </Suspense>

        {/* STATION 1: 🍽️ BÀN ĂN & TỦ LẠNH (Đi chợ & Cơm nhà + Nồi lẩu & Giỏ trái cây 3D) */}
        {isCategoryForMember('food', activeMember) && (
          <RoomStation
            position={[-1.65, 0, -1.35]}
            labelPosition={[0, 2.05, 0]}
            emoji="🍽️"
            label="Đi chợ & Cơm nhà"
            amount={totals.food}
            accentColor="#f97316"
            isSelected={selectedCategory === 'food'}
            onSelect={() => onSelectCategory('food')}
          >
            <Suspense fallback={null}>
              <GlbModel url="/models/furniture/fridge.glb" position={[-0.78, 0, -0.78]} targetSize={1.7} />
              <GlbModel url="/models/furniture/dining-table.glb" position={[0.25, 0, 0.12]} targetSize={1.35} />
              <GlbModel url="/models/furniture/chair.glb" position={[0.25, 0, 0.85]} rotation={[0, Math.PI, 0]} targetSize={0.78} />
              <GlbModel url="/models/furniture/chair.glb" position={[0.92, 0, 0.12]} rotation={[0, -Math.PI / 2, 0]} targetSize={0.78} />
            </Suspense>
            {/* Family Hotpot Bowl on Dining Table */}
            <group position={[0.12, 0.78, 0.08]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.22, 0.18, 0.14, 20]} />
                <meshStandardMaterial color="#dc2626" roughness={0.35} />
              </mesh>
              <mesh position={[0, 0.06, 0]}>
                <cylinderGeometry args={[0.19, 0.19, 0.025, 20]} />
                <meshStandardMaterial color="#fb923c" roughness={0.35} />
              </mesh>
            </group>
            {/* Colorful Fruit Basket */}
            <group position={[0.46, 0.76, 0.24]}>
              <mesh position={[-0.05, 0.06, 0]} castShadow>
                <sphereGeometry args={[0.075, 12, 12]} />
                <meshStandardMaterial color="#ef4444" roughness={0.4} />
              </mesh>
              <mesh position={[0.06, 0.055, 0.03]} castShadow>
                <sphereGeometry args={[0.07, 12, 12]} />
                <meshStandardMaterial color="#facc15" roughness={0.4} />
              </mesh>
              <mesh position={[0.0, 0.06, -0.06]} castShadow>
                <sphereGeometry args={[0.07, 12, 12]} />
                <meshStandardMaterial color="#22c55e" roughness={0.4} />
              </mesh>
            </group>
          </RoomStation>
        )}

        {/* STATION 2: 💎 KÉT SẮT & TÀI SẢN (Tiền mặt, Thỏi Vàng 3D, Mô hình Sổ Đỏ & Đất) */}
        {isCategoryForMember('savings', activeMember) && (
          <RoomStation
            position={[1.7, 0, -1.4]}
            labelPosition={[0, 2.15, 0]}
            emoji="💎"
            label="Tài sản & Tiết kiệm"
            amount={Math.max(0, totals.savings)}
            accentColor="#10b981"
            isSelected={selectedCategory === 'savings'}
            onSelect={() => onSelectCategory('savings')}
          >
            {/* Emerald Safe */}
            <RoundedBox args={[0.92, 0.96, 0.82]} radius={0.1} position={[0.35, 0.48, -0.35]} castShadow>
              <meshStandardMaterial color="#059669" roughness={0.35} metalness={0.3} />
            </RoundedBox>
            <mesh position={[0.35, 0.52, 0.08]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.18, 0.18, 0.06, 20]} />
              <meshStandardMaterial color="#fde047" metalness={0.75} roughness={0.2} />
            </mesh>

            {/* Stacked 3D Gold Bars (Vàng tích lũy!) */}
            <group position={[0.35, 1.0, -0.35]}>
              <RoundedBox args={[0.34, 0.11, 0.16]} radius={0.025} position={[-0.18, 0.055, 0.08]} castShadow>
                <meshStandardMaterial color="#facc15" metalness={0.85} roughness={0.18} />
              </RoundedBox>
              <RoundedBox args={[0.34, 0.11, 0.16]} radius={0.025} position={[0.18, 0.055, 0.08]} castShadow>
                <meshStandardMaterial color="#facc15" metalness={0.85} roughness={0.18} />
              </RoundedBox>
              <RoundedBox args={[0.34, 0.11, 0.16]} radius={0.025} position={[0, 0.17, 0.08]} castShadow>
                <meshStandardMaterial color="#fde047" emissive="#f59e0b" emissiveIntensity={0.22} metalness={0.9} roughness={0.15} />
              </RoundedBox>
            </group>

            {/* Mini Land Plot + Red Sổ Đỏ Title Deed (Hùn mua đất!) */}
            <group position={[-0.65, 0.06, -0.35]}>
              <RoundedBox args={[0.68, 0.12, 0.58]} radius={0.04} castShadow>
                <meshStandardMaterial color="#4ade80" roughness={0.7} />
              </RoundedBox>
              <RoundedBox args={[0.24, 0.2, 0.22]} radius={0.03} position={[-0.12, 0.16, -0.05]} castShadow>
                <meshStandardMaterial color="#fef3c7" roughness={0.6} />
              </RoundedBox>
              <mesh position={[-0.12, 0.31, -0.05]} rotation={[0, Math.PI / 4, 0]} castShadow>
                <coneGeometry args={[0.2, 0.16, 4]} />
                <meshStandardMaterial color="#ef4444" roughness={0.45} />
              </mesh>
              {/* Floating Crimson Sổ Đỏ */}
              <Float speed={2.4} floatIntensity={0.12} rotationIntensity={0.18}>
                <RoundedBox args={[0.26, 0.34, 0.04]} radius={0.015} position={[0.16, 0.42, 0.08]} rotation={[0, -0.25, 0.08]} castShadow>
                  <meshStandardMaterial color="#dc2626" emissive="#b91c1c" emissiveIntensity={0.25} roughness={0.35} />
                </RoundedBox>
              </Float>
            </group>

            {/* Pink Piggy Bank (Tiền mặt) */}
            <group position={[-0.58, 0.34, 0.42]} rotation={[0, 0.45, 0]}>
              <mesh castShadow scale={[1.25, 0.95, 0.95]}>
                <sphereGeometry args={[0.32, 24, 24]} />
                <meshStandardMaterial color="#f472b6" roughness={0.35} />
              </mesh>
              <mesh position={[0.38, -0.02, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
                <cylinderGeometry args={[0.1, 0.11, 0.1, 16]} />
                <meshStandardMaterial color="#f9a8d4" roughness={0.4} />
              </mesh>
            </group>

            <CoinStackInstanced key={coinCount} count={coinCount} />

            <Float speed={3} floatIntensity={0.2} rotationIntensity={1}>
              <mesh position={[0.35, 1.48, -0.35]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.14, 0.14, 0.04, 20]} />
                <meshStandardMaterial color="#fde047" emissive="#f59e0b" emissiveIntensity={0.35} metalness={0.7} />
              </mesh>
            </Float>
          </RoomStation>
        )}

        {/* STATION 3: 📄 BÀN SỔ NỢ & THẺ TÍN DỤNG 3D */}
        {isCategoryForMember('debt', activeMember) && (
          <RoomStation
            position={[-1.55, 0, 1.55]}
            labelPosition={[0, 2.0, 0]}
            emoji="💳"
            label="Nợ & Thẻ tín dụng"
            amount={totals.debt}
            accentColor="#e11d48"
            isSelected={selectedCategory === 'debt'}
            onSelect={() => onSelectCategory('debt')}
          >
            <Suspense fallback={null}>
              <GlbModel url="/models/furniture/desk.glb" position={[0, 0, 0]} targetSize={1.45} />
              <GlbModel url="/models/furniture/lamp.glb" position={[-0.38, 0.72, -0.15]} targetSize={0.5} />
              <GlbModel url="/models/furniture/books.glb" position={[0.22, 0.72, 0.05]} targetSize={0.42} />
            </Suspense>

            {/* Floating Metallic Purple 3D Credit Card with Golden EMV Chip */}
            <Float speed={2.6} floatIntensity={0.16} rotationIntensity={0.25}>
              <group position={[0.05, 1.38, 0.12]} rotation={[0.15, 0.35, -0.06]}>
                <RoundedBox args={[0.56, 0.35, 0.03]} radius={0.03} castShadow>
                  <meshStandardMaterial color="#7c3aed" emissive="#6d28d9" emissiveIntensity={0.25} metalness={0.55} roughness={0.22} />
                </RoundedBox>
                <mesh position={[-0.14, 0.03, 0.018]}>
                  <boxGeometry args={[0.1, 0.08, 0.01]} />
                  <meshStandardMaterial color="#facc15" metalness={0.85} roughness={0.2} />
                </mesh>
                <mesh position={[0, -0.09, 0.018]}>
                  <boxGeometry args={[0.42, 0.035, 0.008]} />
                  <meshStandardMaterial color="#e9d5ff" roughness={0.4} />
                </mesh>
              </group>
            </Float>
          </RoomStation>
        )}

        {/* STATION 4: ⚡ TỦ ĐIỆN, NƯỚC & WIFI */}
        {isCategoryForMember('utilities', activeMember) && (
          <RoomStation
            position={[1.75, 0, 1.55]}
            labelPosition={[0.45, 1.15, 0.35]}
            emoji="⚡"
            label="Điện, Nước & WiFi"
            amount={totals.utilities}
            accentColor="#eab308"
            isSelected={selectedCategory === 'utilities'}
            onSelect={() => onSelectCategory('utilities')}
          >
            <RoundedBox args={[1.05, 0.72, 0.56]} radius={0.08} position={[0, 0.36, 0]} castShadow>
              <meshStandardMaterial color="#fef9c3" roughness={0.55} />
            </RoundedBox>
            <RoundedBox args={[0.38, 0.42, 0.12]} radius={0.04} position={[-0.25, 0.92, 0]} castShadow>
              <meshStandardMaterial color="#facc15" roughness={0.35} />
            </RoundedBox>
            <mesh position={[-0.25, 0.95, 0.07]}>
              <boxGeometry args={[0.24, 0.14, 0.02]} />
              <meshStandardMaterial color="#0f172a" emissive="#22c55e" emissiveIntensity={0.65} />
            </mesh>
            <RoundedBox args={[0.42, 0.12, 0.28]} radius={0.04} position={[0.26, 0.78, 0]} castShadow>
              <meshStandardMaterial color="#1e293b" roughness={0.3} metalness={0.2} />
            </RoundedBox>
            <mesh position={[0.14, 1.0, -0.08]} rotation={[0, 0, 0.15]}>
              <cylinderGeometry args={[0.018, 0.018, 0.38, 8]} />
              <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.45} />
            </mesh>
            <mesh position={[0.38, 1.0, -0.08]} rotation={[0, 0, -0.15]}>
              <cylinderGeometry args={[0.018, 0.018, 0.38, 8]} />
              <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.45} />
            </mesh>
            <Float speed={2.6} floatIntensity={0.14} rotationIntensity={0}>
              <mesh position={[0, 1.38, 0]}>
                <sphereGeometry args={[0.11, 14, 14]} />
                <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.4} />
              </mesh>
            </Float>
          </RoomStation>
        )}

        {/* Active Family Member */}
        <ChibiCharacter
          member={activeMemberObj}
          isSelected={true}
          position={[0, 0.04, 0.35]}
          rotation={[0, 0.25, 0]}
          scale={0.88}
        />

        <ContactShadows frames={1} position={[0, 0.01, 0]} opacity={0.32} scale={10} blur={2} far={4} />
      </group>

      <RoomCameraRig cameraPos={HOME_CAMERA_POS} minDistance={5.0} maxDistance={18} />
    </>
  );
}
