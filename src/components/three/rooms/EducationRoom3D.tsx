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

const EDU_CAMERA_POS: [number, number, number] = [7.8, 6.8, 8.0];

interface EducationRoom3DProps {
  activeMember: MemberFilter;
  selectedCategory: string | null;
  transactions: Transaction[];
  ecoMode?: boolean;
  onSelectCategory: (cat: string | null) => void;
}

export function EducationRoom3D({
  activeMember,
  selectedCategory,
  transactions,
  ecoMode = false,
  onSelectCategory,
}: EducationRoom3DProps) {
  const totals = useMemo(() => {
    const filtered = transactions.filter(
      (t) =>
        resolveTransactionZone(t) === 'education' &&
        (activeMember === 'all' || t.member_id === activeMember)
    );
    return {
      winie: filtered.filter((t) => t.category === 'edu_winie').reduce((s, t) => s + t.amount, 0),
      winieSkills: filtered
        .filter((t) => t.category === 'edu_winie_skills')
        .reduce((s, t) => s + t.amount, 0),
      parents: filtered
        .filter((t) => t.category === 'edu_parents')
        .reduce((s, t) => s + t.amount, 0),
      parentsBooks: filtered
        .filter((t) => t.category === 'edu_parents_books')
        .reduce((s, t) => s + t.amount, 0),
    };
  }, [transactions, activeMember]);

  const activeMemberObj =
    activeMember === 'all' || activeMember === 'family'
      ? FAMILY_MEMBERS[2]
      : FAMILY_MEMBERS.find((m) => m.id === activeMember) ?? FAMILY_MEMBERS[0];

  return (
    <>
      <color attach="background" args={['#e0e7ff']} />
      <fog attach="fog" args={['#e0e7ff', 13, 26]} />

      <SceneLighting mood="cool" sparkles={true} ecoMode={ecoMode} sceneKey="education" />
      <ResponsiveFov desktopFov={41} mobileFov={55} />

      <group position={[0, -0.8, 0]}>
        {/* Study Room Floor */}
        <RoundedBox args={[7.0, 0.3, 6.8]} radius={0.12} position={[0, -0.15, 0]} receiveShadow>
          <meshStandardMaterial color="#fde68a" roughness={0.75} />
        </RoundedBox>

        {/* Walls */}
        <RoundedBox args={[7.0, 3.1, 0.24]} radius={0.08} position={[0, 1.5, -3.3]} receiveShadow>
          <meshStandardMaterial color="#eef2ff" roughness={0.8} />
        </RoundedBox>
        <RoundedBox args={[0.24, 3.1, 6.8]} radius={0.08} position={[-3.4, 1.5, 0]} receiveShadow>
          <meshStandardMaterial color="#e0e7ff" roughness={0.8} />
        </RoundedBox>

        {/* Classroom Chalkboard */}
        <group position={[0, 1.85, -3.15]}>
          <RoundedBox args={[2.6, 1.25, 0.08]} radius={0.05}>
            <meshStandardMaterial color="#b45309" roughness={0.6} />
          </RoundedBox>
          <mesh position={[0, 0, 0.045]}>
            <boxGeometry args={[2.4, 1.05, 0.03]} />
            <meshStandardMaterial color="#065f46" roughness={0.85} />
          </mesh>
        </group>

        {/* Rug & Plant */}
        <Suspense fallback={null}>
          <GlbModel url="/models/furniture/rug.glb" position={[0, 0.01, 0.5]} targetSize={2.6} />
          <GlbModel url="/models/furniture/potted-plant.glb" position={[-2.8, 0, 2.6]} targetSize={0.95} />
        </Suspense>

        {/* WINIE STATION 1: 🏫 HỌC PHÍ TRƯỜNG WINIE */}
        {isCategoryForMember('edu_winie', activeMember) && (
          <RoomStation
            position={[-1.85, 0, -1.25]}
            labelPosition={[0, 2.05, 0]}
            emoji="🏫"
            label="Học phí trường Winie"
            amount={totals.winie}
            accentColor="#f59e0b"
            isSelected={selectedCategory === 'edu_winie'}
            onSelect={() => onSelectCategory('edu_winie')}
          >
            <Suspense fallback={null}>
              <GlbModel url="/models/furniture/desk.glb" position={[0, 0, 0]} targetSize={1.35} />
              <GlbModel url="/models/furniture/chair.glb" position={[0, 0, 0.75]} rotation={[0, Math.PI, 0]} targetSize={0.75} />
              <GlbModel url="/models/furniture/books.glb" position={[-0.32, 0.68, 0]} targetSize={0.44} />
            </Suspense>
            <Float speed={2.6} floatIntensity={0.16} rotationIntensity={0.8}>
              <mesh position={[0.25, 1.4, 0]}>
                <octahedronGeometry args={[0.14, 0]} />
                <meshStandardMaterial color="#facc15" emissive="#f59e0b" emissiveIntensity={0.45} />
              </mesh>
            </Float>
          </RoomStation>
        )}

        {/* WINIE STATION 2: 🎨 NĂNG KHIẾU & SÁCH WINIE (Đàn Piano mini + Bảng vẽ màu + Gấu bông) */}
        {isCategoryForMember('edu_winie_skills', activeMember) && (
          <RoomStation
            position={[1.85, 0, -1.25]}
            labelPosition={[0, 2.05, 0]}
            emoji="🎨"
            label="Năng khiếu & Sách Winie"
            amount={totals.winieSkills}
            accentColor="#f97316"
            isSelected={selectedCategory === 'edu_winie_skills'}
            onSelect={() => onSelectCategory('edu_winie_skills')}
          >
            {/* Mini Piano Keyboard Stand */}
            <RoundedBox args={[1.15, 0.64, 0.48]} radius={0.06} position={[0, 0.32, -0.15]} castShadow>
              <meshStandardMaterial color="#fb923c" roughness={0.45} />
            </RoundedBox>
            <RoundedBox args={[1.0, 0.08, 0.24]} radius={0.02} position={[0, 0.66, 0.02]}>
              <meshStandardMaterial color="#ffffff" roughness={0.3} />
            </RoundedBox>
            {[-0.32, -0.16, 0.08, 0.24].map((x) => (
              <mesh key={x} position={[x, 0.71, -0.02]}>
                <boxGeometry args={[0.07, 0.06, 0.14]} />
                <meshStandardMaterial color="#1e293b" roughness={0.4} />
              </mesh>
            ))}
            <Suspense fallback={null}>
              <GlbModel url="/models/furniture/bear.glb" position={[0.42, 0.64, -0.25]} rotation={[0, -0.35, 0]} targetSize={0.5} />
              <GlbModel url="/models/furniture/books.glb" position={[-0.35, 0.64, -0.25]} targetSize={0.4} />
            </Suspense>
          </RoomStation>
        )}

        {/* PARENTS STATION 1: 💻 KHÓA HỌC & CÔNG CỤ AI */}
        {isCategoryForMember('edu_parents', activeMember) && (
          <RoomStation
            position={[-1.8, 0, 1.55]}
            labelPosition={[0, 2.1, 0]}
            emoji="💻"
            label="Khóa học & Công cụ AI"
            amount={totals.parents}
            accentColor="#6366f1"
            isSelected={selectedCategory === 'edu_parents'}
            onSelect={() => onSelectCategory('edu_parents')}
          >
            <Suspense fallback={null}>
              <GlbModel url="/models/furniture/desk.glb" position={[0, 0, 0.15]} targetSize={1.4} />
              <GlbModel url="/models/furniture/laptop.glb" position={[0, 0.7, 0.15]} targetSize={0.6} />
              <GlbModel url="/models/furniture/lamp.glb" position={[0.45, 0.7, 0.05]} targetSize={0.48} />
            </Suspense>
            {/* Glowing Floating AI Core Orb */}
            <Float speed={3.0} floatIntensity={0.18} rotationIntensity={0.8}>
              <mesh position={[-0.25, 1.38, 0.1]}>
                <icosahedronGeometry args={[0.16, 1]} />
                <meshStandardMaterial color="#38bdf8" emissive="#6366f1" emissiveIntensity={0.7} roughness={0.2} metalness={0.4} />
              </mesh>
            </Float>
          </RoomStation>
        )}

        {/* PARENTS STATION 2: 📖 SÁCH & CHỨNG CHỈ */}
        {isCategoryForMember('edu_parents_books', activeMember) && (
          <RoomStation
            position={[1.8, 0, 1.55]}
            labelPosition={[0, 2.15, 0]}
            emoji="📖"
            label="Sách & Chứng chỉ"
            amount={totals.parentsBooks}
            accentColor="#4f46e5"
            isSelected={selectedCategory === 'edu_parents_books'}
            onSelect={() => onSelectCategory('edu_parents_books')}
          >
            <Suspense fallback={null}>
              <GlbModel url="/models/furniture/bookcase.glb" position={[0, 0, -0.25]} targetSize={1.72} />
              <GlbModel url="/models/furniture/books.glb" position={[-0.25, 0, 0.45]} targetSize={0.5} />
            </Suspense>
            {/* Golden Certificate Trophy */}
            <Float speed={2.2} floatIntensity={0.14} rotationIntensity={0.3}>
              <group position={[0.35, 1.32, 0.25]}>
                <mesh castShadow>
                  <cylinderGeometry args={[0.13, 0.06, 0.24, 16]} />
                  <meshStandardMaterial color="#facc15" emissive="#f59e0b" emissiveIntensity={0.35} metalness={0.85} roughness={0.18} />
                </mesh>
                <mesh position={[0, -0.15, 0]}>
                  <cylinderGeometry args={[0.12, 0.14, 0.06, 16]} />
                  <meshStandardMaterial color="#b45309" roughness={0.4} />
                </mesh>
              </group>
            </Float>
          </RoomStation>
        )}

        {/* Active Family Member */}
        <ChibiCharacter
          member={activeMemberObj}
          isSelected={true}
          position={[0, 0.04, 0.35]}
          rotation={[0, 0, 0]}
          scale={0.88}
        />

        <ContactShadows frames={1} position={[0, 0.01, 0]} opacity={0.3} scale={11} blur={2} far={4} />
      </group>

      <RoomCameraRig cameraPos={EDU_CAMERA_POS} minDistance={5.0} maxDistance={12} />
    </>
  );
}
