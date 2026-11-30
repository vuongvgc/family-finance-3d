import { Canvas } from '@react-three/fiber';
import { ContactShadows, Float, Html, OrbitControls } from '@react-three/drei';
import {
  FAMILY_MEMBERS,
  formatShortVND,
  type MemberFilter,
  type MemberId,
  type Transaction,
} from '../../types/finance';
import { ChibiCharacter } from './ChibiCharacter';

interface CharacterStage3DProps {
  activeMember: MemberFilter;
  transactions: Transaction[];
  onSelectMember: (id: MemberId) => void;
}

const STAGE_POSITIONS: [number, number, number][] = [
  [-2.6, 0, -0.35],
  [-1.3, 0, 0.35],
  [0, 0, 0.6],
  [1.3, 0, 0.35],
  [2.6, 0, -0.35],
];

export function CharacterStage3D({
  activeMember,
  transactions,
  onSelectMember,
}: CharacterStage3DProps) {
  const memberTotals = FAMILY_MEMBERS.reduce<Record<MemberId, number>>(
    (acc, m) => {
      acc[m.id] = transactions
        .filter(
          (t) =>
            t.member_id === m.id &&
            t.tx_type !== 'income' &&
            t.zone !== 'income' &&
            t.category !== 'savings'
        )
        .reduce((sum, t) => sum + t.amount, 0);
      return acc;
    },
    { chong: 0, vo: 0, winie: 0, ngoai: 0, noi: 0 }
  );

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [0, 2.5, 6.4], fov: 42 }}
      className="w-full h-full touch-none"
    >
      <color attach="background" args={['#e0f2fe']} />
      <fog attach="fog" args={['#e0f2fe', 11, 22]} />

      {/* Warm daylight lighting */}
      <hemisphereLight args={['#ffffff', '#bae6fd', 1.15]} />
      <directionalLight
        position={[5, 9, 6]}
        intensity={1.35}
        castShadow
        shadow-mapSize={[1024, 1024]}
      />
      <directionalLight position={[-5, 4, -3]} intensity={0.45} color="#fde68a" />

      {/* Soft pastel floating stage */}
      <group position={[0, -0.85, 0]}>
        <mesh position={[0, -0.25, 0]} receiveShadow>
          <cylinderGeometry args={[3.9, 3.4, 0.5, 48]} />
          <meshStandardMaterial color="#86efac" roughness={0.8} />
        </mesh>
        <mesh position={[0, -0.68, 0]}>
          <cylinderGeometry args={[3.35, 2.5, 0.42, 48]} />
          <meshStandardMaterial color="#d97706" roughness={0.9} />
        </mesh>

        {/* Characters */}
        {FAMILY_MEMBERS.map((member, index) => {
          const pos = STAGE_POSITIONS[index];
          const isSelected = activeMember === member.id;
          const total = memberTotals[member.id];
          return (
            <group key={member.id} position={pos}>
              {/* Individual glowing pad */}
              <mesh position={[0, 0.02, 0]} receiveShadow>
                <cylinderGeometry args={[0.56, 0.62, 0.06, 24]} />
                <meshStandardMaterial
                  color={isSelected ? member.color : '#f0fdf4'}
                  emissive={isSelected ? member.color : '#000000'}
                  emissiveIntensity={isSelected ? 0.25 : 0}
                  roughness={0.5}
                />
              </mesh>

              <ChibiCharacter
                member={member}
                isSelected={isSelected}
                position={[0, 0.05, 0]}
                onClick={() => onSelectMember(member.id)}
              />

              <Html position={[0, 2.25 * member.heightScale + 0.15, 0]} center distanceFactor={8}>
                <button
                  type="button"
                  onClick={() => onSelectMember(member.id)}
                  className={`flex flex-col items-center px-2.5 py-1 rounded-2xl shadow-md border transition-all whitespace-nowrap cursor-pointer ${
                    isSelected
                      ? 'bg-slate-900 text-white border-slate-700 scale-110'
                      : 'bg-white/90 text-slate-800 border-white/80 hover:scale-105'
                  }`}
                >
                  <span className="text-xs font-bold leading-tight">
                    {member.emoji} {member.name}
                  </span>
                  <span
                    className={`text-[10px] font-semibold ${
                      isSelected ? 'text-amber-300' : 'text-slate-500'
                    }`}
                  >
                    {total > 0 ? formatShortVND(total) : '0đ'}
                  </span>
                </button>
              </Html>
            </group>
          );
        })}

        {/* Floating decorative clouds */}
        <Float speed={1.2} floatIntensity={0.35} rotationIntensity={0}>
          <group position={[-3.5, 2.6, -2.5]}>
            <mesh>
              <sphereGeometry args={[0.5, 16, 16]} />
              <meshStandardMaterial color="#ffffff" roughness={0.9} />
            </mesh>
            <mesh position={[0.45, -0.08, 0]}>
              <sphereGeometry args={[0.38, 16, 16]} />
              <meshStandardMaterial color="#ffffff" roughness={0.9} />
            </mesh>
            <mesh position={[-0.45, -0.1, 0]}>
              <sphereGeometry args={[0.34, 16, 16]} />
              <meshStandardMaterial color="#ffffff" roughness={0.9} />
            </mesh>
          </group>
        </Float>

        <Float speed={1.4} floatIntensity={0.4} rotationIntensity={0}>
          <group position={[3.6, 2.8, -2.8]}>
            <mesh>
              <sphereGeometry args={[0.45, 16, 16]} />
              <meshStandardMaterial color="#ffffff" roughness={0.9} />
            </mesh>
            <mesh position={[0.4, -0.1, 0]}>
              <sphereGeometry args={[0.32, 16, 16]} />
              <meshStandardMaterial color="#ffffff" roughness={0.9} />
            </mesh>
          </group>
        </Float>

        <ContactShadows position={[0, 0.01, 0]} opacity={0.35} scale={9} blur={2.2} far={4} />
      </group>

      <OrbitControls
        enablePan={false}
        enableZoom={false}
        minPolarAngle={Math.PI / 3.2}
        maxPolarAngle={Math.PI / 2.25}
        minAzimuthAngle={-Math.PI / 4}
        maxAzimuthAngle={Math.PI / 4}
      />
    </Canvas>
  );
}
