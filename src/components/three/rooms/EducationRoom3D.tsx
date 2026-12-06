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

const EDU_CAMERA_POS: [number, number, number] = [7.4, 6.6, 7.6];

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
      parents: filtered.filter((t) => t.category === 'edu_parents').reduce((s, t) => s + t.amount, 0),
    };
  }, [transactions, activeMember]);

  const activeMemberObj =
    activeMember === 'all'
      ? FAMILY_MEMBERS[2]
      : FAMILY_MEMBERS.find((m) => m.id === activeMember) ?? FAMILY_MEMBERS[0];

  return (
    <>
      <color attach="background" args={['#e0e7ff']} />
      <fog attach="fog" args={['#e0e7ff', 13, 25]} />

      <SceneLighting mood="cool" sparkles={true} ecoMode={ecoMode} sceneKey="education" />
      <ResponsiveFov desktopFov={40} mobileFov={54} />

      <group position={[0, -0.8, 0]}>
        {/* Study Room Floor */}
        <RoundedBox args={[6.4, 0.3, 6.4]} radius={0.12} position={[0, -0.15, 0]} receiveShadow>
          <meshStandardMaterial color="#fde68a" roughness={0.75} />
        </RoundedBox>

        {/* Walls */}
        <RoundedBox args={[6.4, 3.1, 0.24]} radius={0.08} position={[0, 1.5, -3.1]} receiveShadow>
          <meshStandardMaterial color="#eef2ff" roughness={0.8} />
        </RoundedBox>
        <RoundedBox args={[0.24, 3.1, 6.4]} radius={0.08} position={[-3.1, 1.5, 0]} receiveShadow>
          <meshStandardMaterial color="#e0e7ff" roughness={0.8} />
        </RoundedBox>

        {/* Classroom Chalkboard */}
        <group position={[0, 1.85, -2.95]}>
          <RoundedBox args={[2.5, 1.25, 0.08]} radius={0.05}>
            <meshStandardMaterial color="#b45309" roughness={0.6} />
          </RoundedBox>
          <mesh position={[0, 0, 0.045]}>
            <boxGeometry args={[2.3, 1.05, 0.03]} />
            <meshStandardMaterial color="#065f46" roughness={0.85} />
          </mesh>
        </group>

        {/* Rug & Plant */}
        <Suspense fallback={null}>
          <GlbModel url="/models/furniture/rug.glb" position={[0, 0.01, 0.7]} targetSize={2.6} />
          <GlbModel url="/models/furniture/potted-plant.glb" position={[-2.5, 0, 2.4]} targetSize={0.95} />
        </Suspense>

        {/* STATION 1: 🧸 GÓC HỌC CỦA WINIE (Chỉ hiện cho Winie / Tất cả) */}
        {isCategoryForMember('edu_winie', activeMember) && (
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
            <Suspense fallback={null}>
              <GlbModel url="/models/furniture/desk.glb" position={[0, 0, 0]} targetSize={1.35} />
              <GlbModel url="/models/furniture/chair.glb" position={[0, 0, 0.75]} rotation={[0, Math.PI, 0]} targetSize={0.75} />
              <GlbModel url="/models/furniture/books.glb" position={[-0.32, 0.68, 0]} targetSize={0.44} />
              <GlbModel url="/models/furniture/bear.glb" position={[0.35, 0.68, -0.08]} rotation={[0, -0.35, 0]} targetSize={0.5} />
            </Suspense>
            <Float speed={2.6} floatIntensity={0.16} rotationIntensity={0.8}>
              <mesh position={[0, 1.48, 0]}>
                <octahedronGeometry args={[0.13, 0]} />
                <meshStandardMaterial color="#facc15" emissive="#f59e0b" emissiveIntensity={0.45} />
              </mesh>
            </Float>
          </RoomStation>
        )}

        {/* STATION 2: 💻 GÓC HỌC CỦA BA / MẸ (Chỉ hiện cho Chồng / Vợ / Tất cả) */}
        {isCategoryForMember('edu_parents', activeMember) && (
          <RoomStation
            position={[1.65, 0, -0.8]}
            labelPosition={[0, 2.15, 0]}
            emoji="💻"
            label="Học của Ba / Mẹ"
            amount={totals.parents}
            accentColor="#6366f1"
            isSelected={selectedCategory === 'edu_parents'}
            onSelect={() => onSelectCategory('edu_parents')}
          >
            <Suspense fallback={null}>
              <GlbModel url="/models/furniture/bookcase.glb" position={[0, 0, -0.62]} targetSize={1.68} />
              <GlbModel url="/models/furniture/desk.glb" position={[0, 0, 0.25]} targetSize={1.4} />
              <GlbModel url="/models/furniture/laptop.glb" position={[0, 0.7, 0.25]} targetSize={0.58} />
              <GlbModel url="/models/furniture/lamp.glb" position={[0.45, 0.7, 0.12]} targetSize={0.48} />
            </Suspense>
          </RoomStation>
        )}

        {/* Active Family Member */}
        <ChibiCharacter
          member={activeMemberObj}
          isSelected={true}
          position={[0, 0.04, 1.45]}
          rotation={[0, 0, 0]}
          scale={0.9}
        />

        <ContactShadows frames={1} position={[0, 0.01, 0]} opacity={0.3} scale={10} blur={2} far={4} />
      </group>

      <RoomCameraRig cameraPos={EDU_CAMERA_POS} minDistance={4.8} maxDistance={11} />
    </>
  );
}
