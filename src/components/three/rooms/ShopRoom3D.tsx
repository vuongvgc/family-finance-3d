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

const SHOP_CAMERA_POS: [number, number, number] = [8.4, 7.2, 8.6];

interface ShopRoom3DProps {
  activeMember: MemberFilter;
  selectedCategory: string | null;
  transactions: Transaction[];
  ecoMode?: boolean;
  onSelectCategory: (cat: string | null) => void;
}

export function ShopRoom3D({
  activeMember,
  selectedCategory,
  transactions,
  ecoMode = false,
  onSelectCategory,
}: ShopRoom3DProps) {
  const totals = useMemo(() => {
    const filtered = transactions.filter(
      (t) =>
        resolveTransactionZone(t) === 'shopping' &&
        (activeMember === 'all' || t.member_id === activeMember)
    );
    return {
      winie: filtered.filter((t) => t.category === 'shop_winie').reduce((s, t) => s + t.amount, 0),
      winieToys: filtered
        .filter((t) => t.category === 'shop_winie_toys')
        .reduce((s, t) => s + t.amount, 0),
      clothes: filtered
        .filter((t) => t.category === 'shop_clothes')
        .reduce((s, t) => s + t.amount, 0),
      beauty: filtered
        .filter((t) => t.category === 'shop_beauty')
        .reduce((s, t) => s + t.amount, 0),
      tech: filtered.filter((t) => t.category === 'shop_tech').reduce((s, t) => s + t.amount, 0),
      home: filtered.filter((t) => t.category === 'shop_home').reduce((s, t) => s + t.amount, 0),
      gifts: filtered.filter((t) => t.category === 'shop_gifts').reduce((s, t) => s + t.amount, 0),
    };
  }, [transactions, activeMember]);

  const activeMemberObj =
    activeMember === 'all' || activeMember === 'family'
      ? FAMILY_MEMBERS[1]
      : FAMILY_MEMBERS.find((m) => m.id === activeMember) ?? FAMILY_MEMBERS[1];

  return (
    <>
      <color attach="background" args={['#fce7f3']} />
      <fog attach="fog" args={['#fce7f3', 14, 27]} />

      <SceneLighting mood="pink" sparkles={true} ecoMode={ecoMode} sceneKey="shop" />
      <ResponsiveFov desktopFov={42} mobileFov={55} />

      <group position={[0, -0.8, 0]}>
        {/* Pastel Boutique Floor */}
        <RoundedBox args={[7.6, 0.3, 7.2]} radius={0.14} position={[0, -0.15, 0]} receiveShadow>
          <meshStandardMaterial color="#fdf2f8" roughness={0.6} />
        </RoundedBox>
        <RoundedBox args={[2.0, 0.04, 5.4]} radius={0.02} position={[0, 0.02, 0.2]} receiveShadow>
          <meshStandardMaterial color="#fbcfe8" roughness={0.9} />
        </RoundedBox>

        {/* Boutique Back & Left Walls */}
        <RoundedBox args={[7.6, 3.1, 0.24]} radius={0.08} position={[0, 1.5, -3.5]} receiveShadow>
          <meshStandardMaterial color="#fff1f2" roughness={0.75} />
        </RoundedBox>
        <RoundedBox args={[0.24, 3.1, 7.2]} radius={0.08} position={[-3.7, 1.5, 0]} receiveShadow>
          <meshStandardMaterial color="#fce7f3" roughness={0.75} />
        </RoundedBox>

        {/* Boutique Cash Register & Potted Plant */}
        <Suspense fallback={null}>
          <GlbModel url="/models/mini-market/cash-register.glb" position={[0, 0, -2.75]} targetSize={1.1} />
          <GlbModel url="/models/furniture/potted-plant.glb" position={[-3.0, 0, 2.8]} targetSize={0.9} />
        </Suspense>

        {/* WINIE STATION 1: 🍼 SỮA, TÃ & ĐỒ DÙNG BÉ */}
        {isCategoryForMember('shop_winie', activeMember) && (
          <RoomStation
            position={[-2.1, 0, -1.75]}
            labelPosition={[0, 2.0, 0]}
            emoji="🍼"
            label="Sữa, Tã & Đồ dùng bé"
            amount={totals.winie}
            accentColor="#f59e0b"
            isSelected={selectedCategory === 'shop_winie'}
            onSelect={() => onSelectCategory('shop_winie')}
          >
            {/* Pastel Shelf Counter */}
            <RoundedBox args={[1.35, 0.56, 0.65]} radius={0.07} position={[0, 0.28, 0]} castShadow>
              <meshStandardMaterial color="#fef3c7" roughness={0.5} />
            </RoundedBox>
            {/* Formula Milk Tin */}
            <mesh position={[-0.32, 0.78, -0.05]} castShadow>
              <cylinderGeometry args={[0.17, 0.17, 0.42, 18]} />
              <meshStandardMaterial color="#fbbf24" roughness={0.35} />
            </mesh>
            <mesh position={[-0.32, 1.01, -0.05]}>
              <cylinderGeometry args={[0.18, 0.18, 0.05, 18]} />
              <meshStandardMaterial color="#ffffff" roughness={0.4} />
            </mesh>
            {/* Cute Pastel Diaper Pack */}
            <RoundedBox args={[0.42, 0.34, 0.26]} radius={0.05} position={[0.28, 0.73, -0.04]} castShadow>
              <meshStandardMaterial color="#93c5fd" roughness={0.55} />
            </RoundedBox>
            {/* Floating Baby Bottle */}
            <Float speed={2.6} floatIntensity={0.14} rotationIntensity={0.15}>
              <group position={[0.0, 1.28, 0.12]} rotation={[0, 0, -0.18]}>
                <mesh castShadow>
                  <cylinderGeometry args={[0.09, 0.09, 0.28, 16]} />
                  <meshStandardMaterial color="#ffffff" roughness={0.2} transparent opacity={0.92} />
                </mesh>
                <mesh position={[0, 0.17, 0]}>
                  <cylinderGeometry args={[0.095, 0.095, 0.07, 16]} />
                  <meshStandardMaterial color="#f59e0b" roughness={0.35} />
                </mesh>
                <mesh position={[0, 0.24, 0]}>
                  <sphereGeometry args={[0.045, 12, 12]} />
                  <meshStandardMaterial color="#fde68a" roughness={0.4} />
                </mesh>
              </group>
            </Float>
          </RoomStation>
        )}

        {/* WINIE STATION 2: 🧸 ĐỒ CHƠI & QUẦN ÁO WINIE */}
        {isCategoryForMember('shop_winie_toys', activeMember) && (
          <RoomStation
            position={[2.0, 0, -1.75]}
            labelPosition={[0, 2.05, 0]}
            emoji="🧸"
            label="Đồ chơi & Quần áo Winie"
            amount={totals.winieToys}
            accentColor="#fb923c"
            isSelected={selectedCategory === 'shop_winie_toys'}
            onSelect={() => onSelectCategory('shop_winie_toys')}
          >
            <Suspense fallback={null}>
              <GlbModel url="/models/furniture/bookcase.glb" position={[-0.2, 0, -0.22]} targetSize={1.4} />
              <GlbModel url="/models/furniture/bear.glb" position={[0.25, 0, 0.45]} rotation={[0, -0.35, 0]} targetSize={0.9} />
            </Suspense>
            {/* Colorful Stacked Lego Blocks */}
            <RoundedBox args={[0.28, 0.16, 0.28]} radius={0.02} position={[-0.45, 0.08, 0.48]} castShadow>
              <meshStandardMaterial color="#ef4444" roughness={0.35} />
            </RoundedBox>
            <RoundedBox args={[0.26, 0.16, 0.26]} radius={0.02} position={[-0.45, 0.24, 0.48]} rotation={[0, 0.3, 0]} castShadow>
              <meshStandardMaterial color="#3b82f6" roughness={0.35} />
            </RoundedBox>
            <RoundedBox args={[0.24, 0.16, 0.24]} radius={0.02} position={[-0.45, 0.4, 0.48]} rotation={[0, -0.2, 0]} castShadow>
              <meshStandardMaterial color="#facc15" roughness={0.35} />
            </RoundedBox>
          </RoomStation>
        )}

        {/* STATION 3: 👗 QUẦN ÁO & GIÀY DÉP */}
        {isCategoryForMember('shop_clothes', activeMember) && (
          <RoomStation
            position={[2.15, 0, -1.75]}
            labelPosition={[0, 2.05, 0]}
            emoji="👗"
            label="Quần áo & Giày dép"
            amount={totals.clothes}
            accentColor="#ec4899"
            isSelected={selectedCategory === 'shop_clothes'}
            onSelect={() => onSelectCategory('shop_clothes')}
          >
            <Suspense fallback={null}>
              <GlbModel url="/models/mini-market/shelf-bags.glb" position={[0.2, 0, -0.15]} targetSize={1.42} />
              <GlbModel url="/models/furniture/coat-rack.glb" position={[-0.55, 0, 0.35]} targetSize={1.48} />
            </Suspense>
          </RoomStation>
        )}

        {/* STATION 4: 💄 MỸ PHẨM & LÀM ĐẸP (Gương LED tròn + Nước hoa + Son) */}
        {isCategoryForMember('shop_beauty', activeMember) && (
          <RoomStation
            position={[-2.15, 0, -0.2]}
            labelPosition={[0, 2.05, 0]}
            emoji="💄"
            label="Mỹ phẩm & Làm đẹp"
            amount={totals.beauty}
            accentColor="#f43f5e"
            isSelected={selectedCategory === 'shop_beauty'}
            onSelect={() => onSelectCategory('shop_beauty')}
          >
            {/* Vanity Table */}
            <RoundedBox args={[1.25, 0.62, 0.58]} radius={0.07} position={[0, 0.31, 0]} castShadow>
              <meshStandardMaterial color="#fff1f2" roughness={0.45} />
            </RoundedBox>
            {/* Glowing Circular LED Mirror */}
            <mesh position={[0, 1.05, -0.2]} rotation={[0, 0, 0]}>
              <torusGeometry args={[0.36, 0.035, 14, 32]} />
              <meshStandardMaterial color="#fef08a" emissive="#fde047" emissiveIntensity={0.7} />
            </mesh>
            <mesh position={[0, 1.05, -0.22]}>
              <circleGeometry args={[0.34, 28]} />
              <meshStandardMaterial color="#e0f2fe" metalness={0.65} roughness={0.12} />
            </mesh>
            {/* Perfume Bottle + Lipstick */}
            <RoundedBox args={[0.18, 0.22, 0.14]} radius={0.03} position={[-0.28, 0.73, 0.08]} castShadow>
              <meshStandardMaterial color="#f472b6" roughness={0.2} metalness={0.15} />
            </RoundedBox>
            <mesh position={[0.26, 0.73, 0.1]} castShadow>
              <cylinderGeometry args={[0.045, 0.045, 0.2, 12]} />
              <meshStandardMaterial color="#e11d48" roughness={0.3} />
            </mesh>
          </RoomStation>
        )}

        {/* STATION 5: 📱 CÔNG NGHỆ & PHỤ KIỆN (Màn hình cong + Tai nghe/Phone) */}
        {isCategoryForMember('shop_tech', activeMember) && (
          <RoomStation
            position={[2.35, 0, 0.25]}
            labelPosition={[0, 1.95, 0]}
            emoji="📱"
            label="Công nghệ & Phụ kiện"
            amount={totals.tech}
            accentColor="#0ea5e9"
            isSelected={selectedCategory === 'shop_tech'}
            onSelect={() => onSelectCategory('shop_tech')}
          >
            <RoundedBox args={[1.25, 0.58, 0.62]} radius={0.06} position={[0, 0.29, 0]} castShadow>
              <meshStandardMaterial color="#1e293b" roughness={0.4} />
            </RoundedBox>
            {/* Glowing Monitor */}
            <RoundedBox args={[0.88, 0.5, 0.06]} radius={0.03} position={[0, 0.92, -0.12]} castShadow>
              <meshStandardMaterial color="#0f172a" roughness={0.3} />
            </RoundedBox>
            <mesh position={[0, 0.92, -0.08]}>
              <boxGeometry args={[0.78, 0.4, 0.02]} />
              <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.6} />
            </mesh>
            {/* Floating Smartphone */}
            <Float speed={2.8} floatIntensity={0.14} rotationIntensity={0.25}>
              <RoundedBox args={[0.18, 0.34, 0.03]} radius={0.02} position={[0.38, 1.12, 0.18]} rotation={[0, -0.35, 0.08]} castShadow>
                <meshStandardMaterial color="#0284c7" metalness={0.6} roughness={0.2} />
              </RoundedBox>
            </Float>
          </RoomStation>
        )}

        {/* STATION 6: 🛋️ ĐỒ GIA DỤNG */}
        {isCategoryForMember('shop_home', activeMember) && (
          <RoomStation
            position={[-2.05, 0, 1.9]}
            labelPosition={[0, 1.85, 0]}
            emoji="🛋️"
            label="Đồ gia dụng"
            amount={totals.home}
            accentColor="#8b5cf6"
            isSelected={selectedCategory === 'shop_home'}
            onSelect={() => onSelectCategory('shop_home')}
          >
            <Suspense fallback={null}>
              <GlbModel url="/models/furniture/dining-table.glb" position={[-0.1, 0, 0]} targetSize={1.15} />
              <GlbModel url="/models/furniture/coffee-machine.glb" position={[-0.1, 0.66, 0]} targetSize={0.5} />
              <GlbModel url="/models/mini-market/shopping-cart.glb" position={[0.72, 0, 0.35]} rotation={[0, -0.4, 0]} targetSize={0.82} />
            </Suspense>
          </RoomStation>
        )}

        {/* STATION 7: 🎁 QUÀ BIẾU NỘI / NGOẠI */}
        {isCategoryForMember('shop_gifts', activeMember) && (
          <RoomStation
            position={[2.0, 0, 2.05]}
            labelPosition={[0, 1.9, 0]}
            emoji="🎁"
            label="Quà Nội / Ngoại"
            amount={totals.gifts}
            accentColor="#14b8a6"
            isSelected={selectedCategory === 'shop_gifts'}
            onSelect={() => onSelectCategory('shop_gifts')}
          >
            <Suspense fallback={null}>
              <GlbModel url="/models/holiday/present-a.glb" position={[-0.32, 0, 0.1]} targetSize={0.82} />
              <GlbModel url="/models/holiday/present-b.glb" position={[0.38, 0, 0.2]} targetSize={0.72} />
              <GlbModel url="/models/holiday/present-a.glb" position={[0.05, 0, -0.35]} rotation={[0, 0.5, 0]} targetSize={0.65} />
            </Suspense>
          </RoomStation>
        )}

        {/* Active Family Member browsing */}
        <ChibiCharacter
          member={activeMemberObj}
          isSelected={true}
          position={[0, 0.04, 0.25]}
          rotation={[0, 0.25, 0]}
          scale={0.86}
        />

        <ContactShadows frames={1} position={[0, 0.01, 0]} opacity={0.3} scale={12} blur={2} far={4} />
      </group>

      <RoomCameraRig cameraPos={SHOP_CAMERA_POS} minDistance={5.2} maxDistance={13} />
    </>
  );
}
