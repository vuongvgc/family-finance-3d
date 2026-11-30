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

interface EducationRoom3DProps {
  activeMember: MemberFilter;
  selectedCategory: string | null;
  transactions: Transaction[];
  onSelectCategory: (cat: string | null) => void;
}

export function EducationRoom3D({
  activeMember,
  selectedCategory,
  transactions,
  onSelectCategory,
}: EducationRoom3DProps) {
  const totals = useMemo(() => {
    const filtered = transactions.filter(
      (t) =>
        t.zone === 'education' &&
        (activeMember === 'all' || t.member_id === activeMember)
    );
    return {
      winie: filtered.filter((t) => t.category === 'edu_winie').reduce((s, t) => s + t.amount, 0),
      parents: filtered.filter((t) => t.category === 'edu_parents').reduce((s, t) => s + t.amount, 0),
    };
  }, [transactions, activeMember]);

  const activeMemberObj =
    activeMember === 'all'
      ? FAMILY_MEMBERS[2] // Winie studying!
      : FAMILY_MEMBERS.find((m) => m.id === activeMember) ?? FAMILY_MEMBERS[0];

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [5.6, 5.1, 5.8], fov: 40 }}
      className="w-full h-full touch-none"
      onPointerMissed={() => {
        if (selectedCategory) onSelectCategory(null);
      }}
    >
      <color attach="background" args={['#e0e7ff']} />
      <fog attach="fog" args={['#e0e7ff', 12, 24]} />

      <hemisphereLight args={['#ffffff', '#c7d2fe', 1.15]} />
      <directionalLight
        position={[6, 10, 6]}
        intensity={1.3}
        color="#eef2ff"
        castShadow
        shadow-mapSize={[1024, 1024]}
      />
      <pointLight position={[0, 3.2, 0]} intensity={0.6} color="#fef3c7" />

      <group position={[0, -0.8, 0]}>
        {/* Study Room Floor */}
        <RoundedBox args={[6.4, 0.3, 6.4]} radius={0.12} position={[0, -0.15, 0]} receiveShadow>
          <meshStandardMaterial color="#fde68a" roughness={0.75} />
        </RoundedBox>
        {/* Center Soft Indigo Rug */}
        <RoundedBox args={[3.2, 0.04, 2.4]} radius={0.02} position={[0, 0.02, 0.4]} receiveShadow>
          <meshStandardMaterial color="#c7d2fe" roughness={0.95} />
        </RoundedBox>

        {/* Walls */}
        <RoundedBox args={[6.4, 3.1, 0.24]} radius={0.08} position={[0, 1.5, -3.1]} receiveShadow>
          <meshStandardMaterial color="#eef2ff" roughness={0.8} />
        </RoundedBox>
        <RoundedBox args={[0.24, 3.1, 6.4]} radius={0.08} position={[-3.1, 1.5, 0]} receiveShadow>
          <meshStandardMaterial color="#e0e7ff" roughness={0.8} />
        </RoundedBox>

        {/* Classroom Chalkboard on Back Wall */}
        <group position={[0, 1.85, -2.95]}>
          <RoundedBox args={[2.5, 1.25, 0.08]} radius={0.05}>
            <meshStandardMaterial color="#b45309" roughness={0.6} />
          </RoundedBox>
          <mesh position={[0, 0, 0.045]}>
            <boxGeometry args={[2.3, 1.05, 0.03]} />
            <meshStandardMaterial color="#065f46" roughness={0.85} />
          </mesh>
        </group>

        {/* STATION 1: 🧸 GÓC HỌC CỦA WINIE */}
        <RoomStation
          position={[-1.65, 0, -0.8]}
          labelPosition={[0, 2.05, 0]}
          emoji="🧸"
          label="Học của Winie"
          amount={totals.winie}
          accentColor="#f59e0b"
          isSelected={selectedCategory === 'edu_winie'}
          onSelect={() => onSelectCategory('edu_winie')}
        >
          {/* Cute Yellow Kid Study Desk */}
          <RoundedBox args={[1.35, 0.1, 0.82]} radius={0.04} position={[0, 0.62, 0]} castShadow>
            <meshStandardMaterial color="#fbbf24" roughness={0.5} />
          </RoundedBox>
          {[
            [-0.55, 0.31, -0.3],
            [0.55, 0.31, -0.3],
            [-0.55, 0.31, 0.3],
            [0.55, 0.31, 0.3],
          ].map(([x, y, z], i) => (
            <mesh key={i} position={[x, y, z]} castShadow>
              <cylinderGeometry args={[0.04, 0.04, 0.62, 10]} />
              <meshStandardMaterial color="#d97706" />
            </mesh>
          ))}
          {/* Colorful Storybooks & Globe */}
          <RoundedBox args={[0.38, 0.1, 0.3]} radius={0.02} position={[-0.32, 0.72, 0.05]} castShadow>
            <meshStandardMaterial color="#f43f5e" />
          </RoundedBox>
          <RoundedBox args={[0.34, 0.08, 0.28]} radius={0.02} position={[-0.3, 0.8, 0.05]} rotation={[0, 0.2, 0]} castShadow>
            <meshStandardMaterial color="#38bdf8" />
          </RoundedBox>
          {/* Mini Globe */}
          <mesh position={[0.36, 0.92, -0.08]} castShadow>
            <sphereGeometry args={[0.18, 18, 18]} />
            <meshStandardMaterial color="#38bdf8" roughness={0.4} />
          </mesh>
          <mesh position={[0.36, 0.72, -0.08]}>
            <cylinderGeometry args={[0.04, 0.09, 0.12, 12]} />
            <meshStandardMaterial color="#94a3b8" />
          </mesh>
          {/* Floating Star */}
          <Float speed={2.6} floatIntensity={0.16} rotationIntensity={0.8}>
            <mesh position={[0, 1.38, 0]}>
              <octahedronGeometry args={[0.14, 0]} />
              <meshStandardMaterial color="#facc15" emissive="#f59e0b" emissiveIntensity={0.45} />
            </mesh>
          </Float>
        </RoomStation>

        {/* STATION 2: 💻 GÓC HỌC CỦA BA / MẸ */}
        <RoomStation
          position={[1.65, 0, -0.8]}
          labelPosition={[0, 2.1, 0]}
          emoji="💻"
          label="Học của Ba / Mẹ"
          amount={totals.parents}
          accentColor="#6366f1"
          isSelected={selectedCategory === 'edu_parents'}
          onSelect={() => onSelectCategory('edu_parents')}
        >
          {/* Tall Bookshelf behind desk */}
          <RoundedBox args={[1.3, 1.65, 0.42]} radius={0.06} position={[0, 0.84, -0.58]} castShadow>
            <meshStandardMaterial color="#4f46e5" roughness={0.6} />
          </RoundedBox>
          {/* Books on shelf */}
          {[-0.38, -0.18, 0.02, 0.22, 0.4].map((x, idx) => (
            <RoundedBox
              key={x}
              args={[0.14, 0.34, 0.28]}
              radius={0.02}
              position={[x, 1.25, -0.52]}
              castShadow
            >
              <meshStandardMaterial
                color={['#f43f5e', '#38bdf8', '#facc15', '#10b981', '#f97316'][idx]}
              />
            </RoundedBox>
          ))}

          {/* Modern Desk + Glowing Laptop */}
          <RoundedBox args={[1.35, 0.1, 0.72]} radius={0.04} position={[0, 0.72, 0.25]} castShadow>
            <meshStandardMaterial color="#f8fafc" roughness={0.45} />
          </RoundedBox>
          {/* Laptop base & screen */}
          <RoundedBox args={[0.56, 0.04, 0.38]} radius={0.02} position={[0, 0.79, 0.28]} castShadow>
            <meshStandardMaterial color="#334155" metalness={0.4} />
          </RoundedBox>
          <RoundedBox
            args={[0.56, 0.38, 0.04]}
            radius={0.02}
            position={[0, 0.98, 0.1]}
            rotation={[-0.2, 0, 0]}
            castShadow
          >
            <meshStandardMaterial color="#1e293b" emissive="#6366f1" emissiveIntensity={0.45} />
          </RoundedBox>
        </RoomStation>

        {/* Active Family Member in study room */}
        <ChibiCharacter
          member={activeMemberObj}
          isSelected={true}
          position={[0, 0.04, 1.4]}
          rotation={[0, 0, 0]}
          scale={0.9}
        />

        <ContactShadows position={[0, 0.01, 0]} opacity={0.3} scale={10} blur={2} far={4} />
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
