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

interface ShopRoom3DProps {
  activeMember: MemberFilter;
  selectedCategory: string | null;
  transactions: Transaction[];
  onSelectCategory: (cat: string | null) => void;
}

export function ShopRoom3D({
  activeMember,
  selectedCategory,
  transactions,
  onSelectCategory,
}: ShopRoom3DProps) {
  const totals = useMemo(() => {
    const filtered = transactions.filter(
      (t) =>
        t.zone === 'shopping' &&
        (activeMember === 'all' || t.member_id === activeMember)
    );
    return {
      winie: filtered.filter((t) => t.category === 'shop_winie').reduce((s, t) => s + t.amount, 0),
      clothes: filtered.filter((t) => t.category === 'shop_clothes').reduce((s, t) => s + t.amount, 0),
      home: filtered.filter((t) => t.category === 'shop_home').reduce((s, t) => s + t.amount, 0),
      gifts: filtered.filter((t) => t.category === 'shop_gifts').reduce((s, t) => s + t.amount, 0),
    };
  }, [transactions, activeMember]);

  const activeMemberObj =
    activeMember === 'all'
      ? FAMILY_MEMBERS[2] // Winie happily browsing the shop by default!
      : FAMILY_MEMBERS.find((m) => m.id === activeMember) ?? FAMILY_MEMBERS[1];

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [5.9, 5.4, 6.0], fov: 40 }}
      className="w-full h-full touch-none"
      onPointerMissed={() => {
        if (selectedCategory) onSelectCategory(null);
      }}
    >
      <color attach="background" args={['#fce7f3']} />
      <fog attach="fog" args={['#fce7f3', 12, 24]} />

      <hemisphereLight args={['#ffffff', '#fbcfe8', 1.15]} />
      <directionalLight
        position={[6, 10, 6]}
        intensity={1.3}
        color="#fff1f2"
        castShadow
        shadow-mapSize={[1024, 1024]}
      />
      <pointLight position={[0, 3.2, 0]} intensity={0.65} color="#fdf2f8" />

      <group position={[0, -0.8, 0]}>
        {/* Pastel Boutique Floor */}
        <RoundedBox args={[6.8, 0.3, 6.8]} radius={0.12} position={[0, -0.15, 0]} receiveShadow>
          <meshStandardMaterial color="#fdf2f8" roughness={0.6} />
        </RoundedBox>
        {/* Center Pink Runner Carpet */}
        <RoundedBox args={[2.0, 0.04, 5.2]} radius={0.02} position={[0, 0.02, 0.2]} receiveShadow>
          <meshStandardMaterial color="#fbcfe8" roughness={0.9} />
        </RoundedBox>

        {/* Boutique Back & Left Walls */}
        <RoundedBox args={[6.8, 3.1, 0.24]} radius={0.08} position={[0, 1.5, -3.3]} receiveShadow>
          <meshStandardMaterial color="#fff1f2" roughness={0.75} />
        </RoundedBox>
        <RoundedBox args={[0.24, 3.1, 6.8]} radius={0.08} position={[-3.3, 1.5, 0]} receiveShadow>
          <meshStandardMaterial color="#fce7f3" roughness={0.75} />
        </RoundedBox>

        {/* Cute Boutique Arch Sign on Back Wall */}
        <RoundedBox args={[2.1, 0.52, 0.1]} radius={0.12} position={[0, 2.35, -3.14]}>
          <meshStandardMaterial color="#ec4899" roughness={0.4} />
        </RoundedBox>

        {/* STATION 1: 🧸 GÓC ĐỒ CHO WINIE */}
        <RoomStation
          position={[-1.85, 0, -1.7]}
          labelPosition={[0, 2.05, 0]}
          emoji="🧸"
          label="Đồ cho Winie"
          amount={totals.winie}
          accentColor="#f59e0b"
          isSelected={selectedCategory === 'shop_winie'}
          onSelect={() => onSelectCategory('shop_winie')}
        >
          {/* Toy & Milk Display Shelf */}
          <RoundedBox args={[1.25, 1.45, 0.55]} radius={0.06} position={[0, 0.74, -0.1]} castShadow>
            <meshStandardMaterial color="#fef3c7" roughness={0.65} />
          </RoundedBox>
          {/* Cute Teddy Bear Head & Ears on Top Shelf */}
          <group position={[-0.25, 1.62, -0.05]}>
            <mesh castShadow>
              <sphereGeometry args={[0.18, 16, 16]} />
              <meshStandardMaterial color="#b45309" roughness={0.8} />
            </mesh>
            <mesh position={[-0.14, 0.15, 0]}>
              <sphereGeometry args={[0.07, 12, 12]} />
              <meshStandardMaterial color="#b45309" roughness={0.8} />
            </mesh>
            <mesh position={[0.14, 0.15, 0]}>
              <sphereGeometry args={[0.07, 12, 12]} />
              <meshStandardMaterial color="#b45309" roughness={0.8} />
            </mesh>
          </group>
          {/* Colorful Toy Blocks */}
          <RoundedBox args={[0.24, 0.24, 0.24]} radius={0.03} position={[0.26, 1.58, -0.05]} castShadow>
            <meshStandardMaterial color="#38bdf8" roughness={0.4} />
          </RoundedBox>
          <RoundedBox args={[0.22, 0.28, 0.22]} radius={0.03} position={[0.05, 0.92, 0.25]} castShadow>
            <meshStandardMaterial color="#fbbf24" roughness={0.4} />
          </RoundedBox>
        </RoomStation>

        {/* STATION 2: 👗 GIÁ TREO QUẦN ÁO & CÁ NHÂN */}
        <RoomStation
          position={[1.85, 0, -1.7]}
          labelPosition={[0, 2.05, 0]}
          emoji="👗"
          label="Quần áo & Cá nhân"
          amount={totals.clothes}
          accentColor="#ec4899"
          isSelected={selectedCategory === 'shop_clothes'}
          onSelect={() => onSelectCategory('shop_clothes')}
        >
          {/* Clothing Rack Frame */}
          <mesh position={[-0.58, 0.75, 0]} castShadow>
            <cylinderGeometry args={[0.035, 0.035, 1.5, 10]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.6} roughness={0.3} />
          </mesh>
          <mesh position={[0.58, 0.75, 0]} castShadow>
            <cylinderGeometry args={[0.035, 0.035, 1.5, 10]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.6} roughness={0.3} />
          </mesh>
          <mesh position={[0, 1.48, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.035, 0.035, 1.24, 10]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.6} roughness={0.3} />
          </mesh>
          {/* Hanging Pastel Outfits */}
          {[
            { x: -0.34, color: '#f472b6' },
            { x: 0, color: '#a855f7' },
            { x: 0.34, color: '#38bdf8' },
          ].map((item) => (
            <RoundedBox
              key={item.x}
              args={[0.24, 0.78, 0.14]}
              radius={0.05}
              position={[item.x, 1.0, 0]}
              castShadow
            >
              <meshStandardMaterial color={item.color} roughness={0.6} />
            </RoundedBox>
          ))}
        </RoomStation>

        {/* STATION 3: 🛋️ KỆ ĐỒ GIA DỤNG */}
        <RoomStation
          position={[-1.85, 0, 1.7]}
          labelPosition={[0, 1.85, 0]}
          emoji="🛋️"
          label="Đồ gia dụng"
          amount={totals.home}
          accentColor="#8b5cf6"
          isSelected={selectedCategory === 'shop_home'}
          onSelect={() => onSelectCategory('shop_home')}
        >
          {/* Modern Home Goods Table */}
          <RoundedBox args={[1.2, 0.68, 0.72]} radius={0.08} position={[0, 0.35, 0]} castShadow>
            <meshStandardMaterial color="#ede9fe" roughness={0.6} />
          </RoundedBox>
          {/* Coffee Maker & Appliance Boxes */}
          <RoundedBox args={[0.34, 0.44, 0.28]} radius={0.05} position={[-0.28, 0.9, 0]} castShadow>
            <meshStandardMaterial color="#7c3aed" roughness={0.35} />
          </RoundedBox>
          <RoundedBox args={[0.38, 0.32, 0.32]} radius={0.04} position={[0.26, 0.84, 0]} castShadow>
            <meshStandardMaterial color="#a78bfa" roughness={0.45} />
          </RoundedBox>
        </RoomStation>

        {/* STATION 4: 🎁 QUẦY QUÀ BIẾU NỘI / NGOẠI */}
        <RoomStation
          position={[1.85, 0, 1.7]}
          labelPosition={[0, 1.9, 0]}
          emoji="🎁"
          label="Quà Nội / Ngoại"
          amount={totals.gifts}
          accentColor="#14b8a6"
          isSelected={selectedCategory === 'shop_gifts'}
          onSelect={() => onSelectCategory('shop_gifts')}
        >
          {/* Gift Counter */}
          <RoundedBox args={[1.15, 0.62, 0.75]} radius={0.08} position={[0, 0.32, 0]} castShadow>
            <meshStandardMaterial color="#ccfbf1" roughness={0.6} />
          </RoundedBox>
          {/* Wrapped Gift Boxes with Golden Ribbons */}
          <group position={[-0.24, 0.82, 0]}>
            <RoundedBox args={[0.38, 0.38, 0.38]} radius={0.04} castShadow>
              <meshStandardMaterial color="#14b8a6" roughness={0.45} />
            </RoundedBox>
            <mesh>
              <boxGeometry args={[0.4, 0.08, 0.08]} />
              <meshStandardMaterial color="#fde047" />
            </mesh>
            <mesh>
              <boxGeometry args={[0.08, 0.4, 0.4]} />
              <meshStandardMaterial color="#fde047" />
            </mesh>
          </group>
          <Float speed={2.5} floatIntensity={0.12} rotationIntensity={0.2}>
            <group position={[0.28, 0.9, 0]}>
              <RoundedBox args={[0.32, 0.32, 0.32]} radius={0.04} castShadow>
                <meshStandardMaterial color="#f43f5e" roughness={0.45} />
              </RoundedBox>
              <mesh>
                <boxGeometry args={[0.07, 0.34, 0.34]} />
                <meshStandardMaterial color="#fde047" />
              </mesh>
            </group>
          </Float>
        </RoomStation>

        {/* Active Family Member browsing in the center */}
        <ChibiCharacter
          member={activeMemberObj}
          isSelected={true}
          position={[0, 0.04, 0.25]}
          rotation={[0, 0.25, 0]}
          scale={0.85}
        />

        <ContactShadows position={[0, 0.01, 0]} opacity={0.3} scale={11} blur={2} far={4} />
      </group>

      <OrbitControls
        enablePan={false}
        minDistance={5}
        maxDistance={11.5}
        minPolarAngle={Math.PI / 5}
        maxPolarAngle={Math.PI / 2.3}
      />
    </Canvas>
  );
}
