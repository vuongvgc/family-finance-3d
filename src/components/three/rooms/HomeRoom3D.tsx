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

interface HomeRoom3DProps {
  activeMember: MemberFilter;
  selectedCategory: string | null;
  transactions: Transaction[];
  onSelectCategory: (cat: string | null) => void;
}

export function HomeRoom3D({
  activeMember,
  selectedCategory,
  transactions,
  onSelectCategory,
}: HomeRoom3DProps) {
  const homeTx = useMemo(
    () =>
      transactions.filter(
        (t) =>
          t.zone === 'home' &&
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
      if (t.category === 'debt') map.debt += t.amount;
    }
    return map;
  }, [homeTx]);

  // Dynamic coin stacks based on savings
  const coinCount = Math.min(12, Math.max(2, Math.floor(totals.savings / 1_000_000) + 2));
  const activeMemberObj =
    activeMember === 'all'
      ? FAMILY_MEMBERS[1] // Vợ welcomes in the living room by default
      : FAMILY_MEMBERS.find((m) => m.id === activeMember) ?? FAMILY_MEMBERS[0];

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [5.6, 5.2, 5.8], fov: 40 }}
      className="w-full h-full touch-none"
      onPointerMissed={() => {
        if (selectedCategory) onSelectCategory(null);
      }}
    >
      <color attach="background" args={['#ffedd5']} />
      <fog attach="fog" args={['#ffedd5', 12, 24]} />

      {/* Warm cozy indoor sunlight */}
      <hemisphereLight args={['#fff7ed', '#fed7aa', 1.1]} />
      <directionalLight
        position={[6, 10, 6]}
        intensity={1.3}
        color="#fffbeb"
        castShadow
        shadow-mapSize={[1024, 1024]}
      />
      <pointLight position={[-2.2, 2.6, -2.2]} intensity={0.7} color="#fde68a" />

      <group position={[0, -0.8, 0]}>
        {/* Wooden Room Floor */}
        <RoundedBox args={[6.4, 0.3, 6.4]} radius={0.12} position={[0, -0.15, 0]} receiveShadow>
          <meshStandardMaterial color="#f5d0a9" roughness={0.75} />
        </RoundedBox>

        {/* Cozy Soft Rug in the Center */}
        <RoundedBox args={[2.6, 0.04, 2.2]} radius={0.02} position={[0, 0.02, 0.5]} receiveShadow>
          <meshStandardMaterial color="#fed7aa" roughness={0.95} />
        </RoundedBox>

        {/* Back Wall (Left-Back) */}
        <RoundedBox args={[6.4, 3.1, 0.24]} radius={0.08} position={[0, 1.5, -3.1]} receiveShadow>
          <meshStandardMaterial color="#fff7ed" roughness={0.8} />
        </RoundedBox>
        {/* Left Wall */}
        <RoundedBox args={[0.24, 3.1, 6.4]} radius={0.08} position={[-3.1, 1.5, 0]} receiveShadow>
          <meshStandardMaterial color="#ffedd5" roughness={0.8} />
        </RoundedBox>

        {/* Sunlit Window on Back Wall */}
        <group position={[0, 1.85, -2.95]}>
          <RoundedBox args={[1.6, 1.15, 0.08]} radius={0.05}>
            <meshStandardMaterial color="#fb923c" roughness={0.5} />
          </RoundedBox>
          <mesh position={[0, 0, 0.03]}>
            <boxGeometry args={[1.4, 0.95, 0.04]} />
            <meshStandardMaterial color="#bae6fd" emissive="#7dd3fc" emissiveIntensity={0.4} />
          </mesh>
          {/* Window cross mullions */}
          <mesh position={[0, 0, 0.06]}>
            <boxGeometry args={[1.4, 0.06, 0.03]} />
            <meshStandardMaterial color="#fff7ed" />
          </mesh>
          <mesh position={[0, 0, 0.06]}>
            <boxGeometry args={[0.06, 0.95, 0.03]} />
            <meshStandardMaterial color="#fff7ed" />
          </mesh>
        </group>

        {/* STATION 1: 🍽️ BÀN ĂN & TỦ LẠNH (Ăn uống) */}
        <RoomStation
          position={[-1.65, 0, -1.35]}
          labelPosition={[0, 2.0, 0]}
          emoji="🍽️"
          label="Ăn uống"
          amount={totals.food}
          accentColor="#f97316"
          isSelected={selectedCategory === 'food'}
          onSelect={() => onSelectCategory('food')}
        >
          {/* Pastel Fridge */}
          <RoundedBox args={[0.78, 1.65, 0.72]} radius={0.1} position={[-0.75, 0.84, -0.75]} castShadow>
            <meshStandardMaterial color="#bae6fd" roughness={0.35} />
          </RoundedBox>
          <mesh position={[-0.44, 1.12, -0.37]}>
            <boxGeometry args={[0.05, 0.32, 0.04]} />
            <meshStandardMaterial color="#f8fafc" metalness={0.4} />
          </mesh>

          {/* Wooden Dining Table */}
          <RoundedBox args={[1.35, 0.1, 0.95]} radius={0.04} position={[0.25, 0.72, 0.15]} castShadow>
            <meshStandardMaterial color="#b45309" roughness={0.65} />
          </RoundedBox>
          {[
            [-0.32, 0.36, -0.22],
            [0.82, 0.36, -0.22],
            [-0.32, 0.36, 0.52],
            [0.82, 0.36, 0.52],
          ].map(([x, y, z], i) => (
            <mesh key={i} position={[x, y, z]} castShadow>
              <cylinderGeometry args={[0.045, 0.045, 0.72, 10]} />
              <meshStandardMaterial color="#92400e" />
            </mesh>
          ))}

          {/* Cute Plates & Soup Pot on Table */}
          <mesh position={[0.25, 0.86, 0.15]} castShadow>
            <cylinderGeometry args={[0.2, 0.18, 0.18, 18]} />
            <meshStandardMaterial color="#ef4444" roughness={0.4} />
          </mesh>
          <mesh position={[-0.12, 0.79, 0.26]}>
            <cylinderGeometry args={[0.14, 0.12, 0.04, 16]} />
            <meshStandardMaterial color="#ffffff" roughness={0.3} />
          </mesh>
          <mesh position={[0.6, 0.79, 0.05]}>
            <cylinderGeometry args={[0.14, 0.12, 0.04, 16]} />
            <meshStandardMaterial color="#ffffff" roughness={0.3} />
          </mesh>
        </RoomStation>

        {/* STATION 2: 🐷 KÉT SẮT & HEO ĐẤT (Tiết kiệm) */}
        <RoomStation
          position={[1.7, 0, -1.4]}
          labelPosition={[0, 2.0, 0]}
          emoji="🐷"
          label="Tiết kiệm"
          amount={totals.savings}
          accentColor="#10b981"
          isSelected={selectedCategory === 'savings'}
          onSelect={() => onSelectCategory('savings')}
        >
          {/* Emerald Safe Box */}
          <RoundedBox args={[0.92, 0.96, 0.82]} radius={0.1} position={[0.35, 0.48, -0.35]} castShadow>
            <meshStandardMaterial color="#059669" roughness={0.4} metalness={0.2} />
          </RoundedBox>
          {/* Safe Dial */}
          <mesh position={[0.35, 0.52, 0.08]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.18, 0.18, 0.06, 20]} />
            <meshStandardMaterial color="#fde047" metalness={0.6} roughness={0.25} />
          </mesh>

          {/* Cute Giant Pink Piggy Bank */}
          <group position={[-0.38, 0.34, 0.25]} rotation={[0, 0.5, 0]}>
            <mesh castShadow scale={[1.25, 0.95, 0.95]}>
              <sphereGeometry args={[0.34, 24, 24]} />
              <meshStandardMaterial color="#f472b6" roughness={0.4} />
            </mesh>
            <mesh position={[0.4, -0.02, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.11, 0.12, 0.1, 16]} />
              <meshStandardMaterial color="#f9a8d4" roughness={0.45} />
            </mesh>
          </group>

          {/* Dynamic Gold Coin Stacks growing with Savings! */}
          <group position={[0.25, 0.05, 0.52]}>
            {Array.from({ length: coinCount }).map((_, idx) => (
              <mesh key={idx} position={[(idx % 2) * 0.26 - 0.13, Math.floor(idx / 2) * 0.075, 0]} castShadow>
                <cylinderGeometry args={[0.12, 0.12, 0.055, 18]} />
                <meshStandardMaterial color="#facc15" metalness={0.65} roughness={0.2} />
              </mesh>
            ))}
          </group>

          {/* Floating Gold Sparkle Coin */}
          <Float speed={3} floatIntensity={0.2} rotationIntensity={1}>
            <mesh position={[0.35, 1.32, -0.35]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.14, 0.14, 0.04, 20]} />
              <meshStandardMaterial color="#fde047" emissive="#f59e0b" emissiveIntensity={0.35} metalness={0.6} />
            </mesh>
          </Float>
        </RoomStation>

        {/* STATION 3: 📄 BÀN HÓA ĐƠN & TRẢ GÓP (Nợ) */}
        <RoomStation
          position={[-1.55, 0, 1.55]}
          labelPosition={[0, 1.85, 0]}
          emoji="📄"
          label="Nợ / Trả góp"
          amount={totals.debt}
          accentColor="#e11d48"
          isSelected={selectedCategory === 'debt'}
          onSelect={() => onSelectCategory('debt')}
        >
          {/* Study / Bill Desk */}
          <RoundedBox args={[1.35, 0.1, 0.78]} radius={0.04} position={[0, 0.74, 0]} castShadow>
            <meshStandardMaterial color="#e2e8f0" roughness={0.5} />
          </RoundedBox>
          <RoundedBox args={[0.12, 0.74, 0.72]} radius={0.03} position={[-0.58, 0.37, 0]} castShadow>
            <meshStandardMaterial color="#94a3b8" />
          </RoundedBox>
          <RoundedBox args={[0.38, 0.74, 0.72]} radius={0.03} position={[0.45, 0.37, 0]} castShadow>
            <meshStandardMaterial color="#64748b" />
          </RoundedBox>

          {/* Glowing Rose Lamp */}
          <mesh position={[-0.42, 0.96, -0.15]} castShadow>
            <cylinderGeometry args={[0.04, 0.1, 0.34, 12]} />
            <meshStandardMaterial color="#334155" />
          </mesh>
          <mesh position={[-0.42, 1.18, -0.15]}>
            <coneGeometry args={[0.18, 0.22, 16]} />
            <meshStandardMaterial color="#fb7185" emissive="#f43f5e" emissiveIntensity={0.45} />
          </mesh>

          {/* Stack of Bills / Folders */}
          <RoundedBox args={[0.36, 0.14, 0.44]} radius={0.02} position={[0.1, 0.86, 0.05]} castShadow>
            <meshStandardMaterial color="#ffe4e6" roughness={0.7} />
          </RoundedBox>
          <RoundedBox args={[0.34, 0.08, 0.42]} radius={0.02} position={[0.14, 0.96, 0.02]} rotation={[0, 0.15, 0]} castShadow>
            <meshStandardMaterial color="#fda4af" roughness={0.7} />
          </RoundedBox>
        </RoomStation>

        {/* STATION 4: ⚡ TỦ ĐIỆN, NƯỚC & WIFI (Sinh hoạt) */}
        <RoomStation
          position={[1.75, 0, 1.55]}
          labelPosition={[0, 1.9, 0]}
          emoji="⚡"
          label="Điện, Nước & WiFi"
          amount={totals.utilities}
          accentColor="#eab308"
          isSelected={selectedCategory === 'utilities'}
          onSelect={() => onSelectCategory('utilities')}
        >
          {/* Utility Console Cabinet */}
          <RoundedBox args={[1.05, 0.72, 0.56]} radius={0.08} position={[0, 0.36, 0]} castShadow>
            <meshStandardMaterial color="#fef9c3" roughness={0.6} />
          </RoundedBox>
          {/* Electric Meter / Panel on left */}
          <RoundedBox args={[0.38, 0.42, 0.12]} radius={0.04} position={[-0.25, 0.92, 0]} castShadow>
            <meshStandardMaterial color="#facc15" roughness={0.4} />
          </RoundedBox>
          <mesh position={[-0.25, 0.95, 0.07]}>
            <boxGeometry args={[0.24, 0.14, 0.02]} />
            <meshStandardMaterial color="#0f172a" emissive="#22c55e" emissiveIntensity={0.6} />
          </mesh>
          {/* WiFi Router with twin antennas on right */}
          <RoundedBox args={[0.42, 0.12, 0.28]} radius={0.04} position={[0.26, 0.78, 0]} castShadow>
            <meshStandardMaterial color="#1e293b" roughness={0.35} />
          </RoundedBox>
          <mesh position={[0.14, 1.0, -0.08]} rotation={[0, 0, 0.15]}>
            <cylinderGeometry args={[0.018, 0.018, 0.38, 8]} />
            <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.4} />
          </mesh>
          <mesh position={[0.38, 1.0, -0.08]} rotation={[0, 0, -0.15]}>
            <cylinderGeometry args={[0.018, 0.018, 0.38, 8]} />
            <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.4} />
          </mesh>
          {/* Cute Water Drop Accent */}
          <Float speed={2.6} floatIntensity={0.14} rotationIntensity={0}>
            <mesh position={[0, 1.38, 0]}>
              <sphereGeometry args={[0.11, 14, 14]} />
              <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.35} />
            </mesh>
          </Float>
        </RoomStation>

        {/* Active Family Member standing in the living room */}
        <ChibiCharacter
          member={activeMemberObj}
          isSelected={true}
          position={[0, 0.04, 0.35]}
          rotation={[0, 0.25, 0]}
          scale={0.85}
        />

        <ContactShadows position={[0, 0.01, 0]} opacity={0.32} scale={10} blur={2} far={4} />
      </group>

      <OrbitControls
        enablePan={false}
        minDistance={4.8}
        maxDistance={11}
        minPolarAngle={Math.PI / 5}
        maxPolarAngle={Math.PI / 2.3}
      />
    </Canvas>
  );
}
