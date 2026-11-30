import { Suspense, useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, OrbitControls, RoundedBox } from '@react-three/drei';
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

interface ShopRoom3DProps {
  activeMember: MemberFilter;
  selectedCategory: string | null;
  transactions: Transaction[];
  paused?: boolean;
  onSelectCategory: (cat: string | null) => void;
}

export function ShopRoom3D({
  activeMember,
  selectedCategory,
  transactions,
  paused = false,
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
      ? FAMILY_MEMBERS[2]
      : FAMILY_MEMBERS.find((m) => m.id === activeMember) ?? FAMILY_MEMBERS[1];

  return (
    <Canvas
      shadows
      frameloop={paused ? 'never' : 'always'}
      dpr={OPTIMAL_DPR}
      gl={OPTIMAL_GL_CONFIG}
      camera={{ position: [7.6, 6.8, 7.8], fov: 40 }}
      className="w-full h-full touch-none"
      onPointerMissed={() => {
        if (selectedCategory) onSelectCategory(null);
      }}
    >
      <CanvasPerf />
      <color attach="background" args={['#fce7f3']} />
      <fog attach="fog" args={['#fce7f3', 13, 25]} />

      <SceneLighting mood="pink" sparkles={true} />
      <ResponsiveFov desktopFov={40} mobileFov={54} />

      <group position={[0, -0.8, 0]}>
        {/* Pastel Boutique Floor */}
        <RoundedBox args={[6.8, 0.3, 6.8]} radius={0.12} position={[0, -0.15, 0]} receiveShadow>
          <meshStandardMaterial color="#fdf2f8" roughness={0.6} />
        </RoundedBox>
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

        {/* Boutique Cash Register & Potted Plant */}
        <Suspense fallback={null}>
          <GlbModel url="/models/mini-market/cash-register.glb" position={[0, 0, -2.55]} targetSize={1.1} />
          <GlbModel url="/models/furniture/potted-plant.glb" position={[-2.7, 0, 2.7]} targetSize={0.9} />
        </Suspense>

        {/* STATION 1: 🧸 GÓC ĐỒ CHO WINIE (Real Kenney Teddy Bear + Shelf) */}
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
          <Suspense fallback={null}>
            <GlbModel url="/models/furniture/bookcase.glb" position={[0, 0, -0.2]} targetSize={1.45} />
            <GlbModel url="/models/furniture/bear.glb" position={[0.1, 0, 0.55]} rotation={[0, 0.4, 0]} targetSize={0.92} />
          </Suspense>
        </RoomStation>

        {/* STATION 2: 👗 GIÁ TREO QUẦN ÁO & CÁ NHÂN (Kenney Coat Rack + Shelf Bags) */}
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
          <Suspense fallback={null}>
            <GlbModel url="/models/mini-market/shelf-bags.glb" position={[0.2, 0, -0.15]} targetSize={1.45} />
            <GlbModel url="/models/furniture/coat-rack.glb" position={[-0.55, 0, 0.35]} targetSize={1.5} />
          </Suspense>
        </RoomStation>

        {/* STATION 3: 🛋️ KỆ ĐỒ GIA DỤNG (Kenney Coffee Machine + Shopping Cart) */}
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
          <Suspense fallback={null}>
            <GlbModel url="/models/furniture/dining-table.glb" position={[-0.1, 0, 0]} targetSize={1.2} />
            <GlbModel url="/models/furniture/coffee-machine.glb" position={[-0.1, 0.68, 0]} targetSize={0.52} />
            <GlbModel url="/models/mini-market/shopping-cart.glb" position={[0.72, 0, 0.35]} rotation={[0, -0.4, 0]} targetSize={0.85} />
          </Suspense>
        </RoomStation>

        {/* STATION 4: 🎁 QUẦY QUÀ BIẾU NỘI / NGOẠI (Real Kenney Holiday Presents!) */}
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
          <Suspense fallback={null}>
            <GlbModel url="/models/holiday/present-a.glb" position={[-0.32, 0, 0.1]} targetSize={0.85} />
            <GlbModel url="/models/holiday/present-b.glb" position={[0.38, 0, 0.2]} targetSize={0.75} />
            <GlbModel url="/models/holiday/present-a.glb" position={[0.05, 0, -0.35]} rotation={[0, 0.5, 0]} targetSize={0.68} />
          </Suspense>
        </RoomStation>

        {/* Active Family Member browsing */}
        <ChibiCharacter
          member={activeMemberObj}
          isSelected={true}
          position={[0, 0.04, 0.25]}
          rotation={[0, 0.25, 0]}
          scale={0.88}
        />

        <ContactShadows frames={1} position={[0, 0.01, 0]} opacity={0.3} scale={11} blur={2} far={4} />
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
