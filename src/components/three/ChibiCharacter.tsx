import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import type { FamilyMember } from '../../types/finance';

interface ChibiCharacterProps {
  member: FamilyMember;
  isSelected?: boolean;
  hasCrown?: boolean;
  speechText?: string | null;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  onClick?: () => void;
}

export function ChibiCharacter({
  member,
  isSelected = false,
  hasCrown = false,
  speechText = null,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  onClick,
}: ChibiCharacterProps) {
  const groupRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const group = groupRef.current;
    if (group) {
      const targetScale = scale * member.heightScale * (isSelected ? 1.12 : 1);
      const curScale = group.scale.x;
      if (Math.abs(curScale - targetScale) > 0.001) {
        group.scale.setScalar(THREE.MathUtils.lerp(curScale, targetScale, 0.12));
      }

      const bounce = isSelected
        ? Math.abs(Math.sin(t * 4.5)) * 0.16
        : Math.sin(t * 2 + position[0]) * 0.03;
      group.position.y = position[1] + bounce;
    }

    if (rightArmRef.current) {
      if (isSelected) {
        rightArmRef.current.rotation.z = 2.3 + Math.sin(t * 8) * 0.35;
      } else if (Math.abs(rightArmRef.current.rotation.z + 0.2) > 0.002) {
        rightArmRef.current.rotation.z = THREE.MathUtils.lerp(rightArmRef.current.rotation.z, -0.2, 0.12);
      }
    }

    if (headRef.current) {
      headRef.current.rotation.y = isSelected ? Math.sin(t * 2.2) * 0.15 : 0;
    }
  });

  const isKid = member.id === 'winie';
  const hasGlasses = member.id === 'chong' || member.id === 'ngoai' || member.id === 'noi';
  const hasBun = member.id === 'vo' || member.id === 'ngoai';

  return (
    <group
      ref={groupRef}
      position={position}
      rotation={rotation}
      onClick={(e) => {
        if (onClick) {
          e.stopPropagation();
          onClick();
        }
      }}
      onPointerOver={() => {
        if (onClick) document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto';
      }}
    >
      {/* Legs */}
      <mesh position={[-0.14, 0.22, 0]} castShadow>
        <capsuleGeometry args={[0.09, 0.22, 8, 12]} />
        <meshStandardMaterial color="#334155" roughness={0.7} />
      </mesh>
      <mesh position={[0.14, 0.22, 0]} castShadow>
        <capsuleGeometry args={[0.09, 0.22, 8, 12]} />
        <meshStandardMaterial color="#334155" roughness={0.7} />
      </mesh>

      {/* Shoes */}
      <RoundedBox args={[0.2, 0.1, 0.28]} radius={0.04} position={[-0.14, 0.06, 0.04]}>
        <meshStandardMaterial color={member.accentColor} roughness={0.5} />
      </RoundedBox>
      <RoundedBox args={[0.2, 0.1, 0.28]} radius={0.04} position={[0.14, 0.06, 0.04]}>
        <meshStandardMaterial color={member.accentColor} roughness={0.5} />
      </RoundedBox>

      {/* Torso */}
      <RoundedBox args={[0.54, 0.58, 0.36]} radius={0.14} position={[0, 0.68, 0]} castShadow>
        <meshStandardMaterial color={member.color} roughness={0.6} />
      </RoundedBox>

      {/* Collar / Overall detail */}
      {isKid ? (
        <RoundedBox args={[0.42, 0.28, 0.39]} radius={0.08} position={[0, 0.56, 0.01]}>
          <meshStandardMaterial color="#38bdf8" roughness={0.6} />
        </RoundedBox>
      ) : (
        <mesh position={[0, 0.88, 0.16]}>
          <boxGeometry args={[0.18, 0.12, 0.06]} />
          <meshStandardMaterial color="#ffffff" roughness={0.5} />
        </mesh>
      )}

      {/* Left Arm */}
      <group position={[-0.34, 0.82, 0]} rotation={[0, 0, 0.2]}>
        <mesh position={[0, -0.15, 0]}>
          <capsuleGeometry args={[0.08, 0.26, 6, 10]} />
          <meshStandardMaterial color={member.color} roughness={0.6} />
        </mesh>
        <mesh position={[0, -0.32, 0]}>
          <sphereGeometry args={[0.085, 10, 10]} />
          <meshStandardMaterial color={member.skinColor} roughness={0.6} />
        </mesh>
      </group>

      {/* Right Arm (waves when selected) */}
      <group ref={rightArmRef} position={[0.34, 0.82, 0]} rotation={[0, 0, -0.2]}>
        <mesh position={[0, -0.15, 0]}>
          <capsuleGeometry args={[0.08, 0.26, 6, 10]} />
          <meshStandardMaterial color={member.color} roughness={0.6} />
        </mesh>
        <mesh position={[0, -0.32, 0]}>
          <sphereGeometry args={[0.085, 10, 10]} />
          <meshStandardMaterial color={member.skinColor} roughness={0.6} />
        </mesh>
      </group>

      {/* Head Group */}
      <group ref={headRef} position={[0, 1.32, 0]}>
        {/* Face */}
        <mesh castShadow>
          <sphereGeometry args={[0.38, 18, 18]} />
          <meshStandardMaterial color={member.skinColor} roughness={0.55} />
        </mesh>

        {/* Hair cap */}
        <mesh position={[0, 0.08, -0.04]}>
          <sphereGeometry args={[0.395, 18, 18, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
          <meshStandardMaterial color={member.hairColor} roughness={0.75} />
        </mesh>

        {/* Hair Bun for Vo & Ngoai */}
        {hasBun && (
          <mesh position={[0, 0.36, -0.2]}>
            <sphereGeometry args={[0.16, 12, 12]} />
            <meshStandardMaterial color={member.hairColor} roughness={0.75} />
          </mesh>
        )}

        {/* Bear-ear beanie for Winie */}
        {isKid && (
          <group position={[0, 0.12, 0]}>
            <mesh position={[-0.26, 0.26, 0]}>
              <sphereGeometry args={[0.12, 12, 12]} />
              <meshStandardMaterial color="#f59e0b" roughness={0.65} />
            </mesh>
            <mesh position={[0.26, 0.26, 0]}>
              <sphereGeometry args={[0.12, 12, 12]} />
              <meshStandardMaterial color="#f59e0b" roughness={0.65} />
            </mesh>
            <mesh position={[0, 0.04, 0]}>
              <sphereGeometry args={[0.405, 18, 18, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
              <meshStandardMaterial color="#fbbf24" roughness={0.65} />
            </mesh>
          </group>
        )}

        {/* Eyes */}
        <mesh position={[-0.13, 0.02, 0.34]}>
          <sphereGeometry args={[0.042, 12, 12]} />
          <meshStandardMaterial color="#0f172a" roughness={0.2} />
        </mesh>
        <mesh position={[0.13, 0.02, 0.34]}>
          <sphereGeometry args={[0.042, 12, 12]} />
          <meshStandardMaterial color="#0f172a" roughness={0.2} />
        </mesh>

        {/* Cute rosy cheeks */}
        <mesh position={[-0.22, -0.06, 0.31]}>
          <sphereGeometry args={[0.055, 12, 12]} />
          <meshStandardMaterial color="#fda4af" roughness={0.8} transparent opacity={0.65} />
        </mesh>
        <mesh position={[0.22, -0.06, 0.31]}>
          <sphereGeometry args={[0.055, 12, 12]} />
          <meshStandardMaterial color="#fda4af" roughness={0.8} transparent opacity={0.65} />
        </mesh>

        {/* Glasses */}
        {hasGlasses && (
          <group position={[0, 0.02, 0.36]}>
            <mesh position={[-0.13, 0, 0]}>
              <torusGeometry args={[0.085, 0.014, 8, 20]} />
              <meshStandardMaterial color="#334155" metalness={0.4} roughness={0.3} />
            </mesh>
            <mesh position={[0.13, 0, 0]}>
              <torusGeometry args={[0.085, 0.014, 8, 20]} />
              <meshStandardMaterial color="#334155" metalness={0.4} roughness={0.3} />
            </mesh>
            <mesh position={[0, 0, 0]}>
              <boxGeometry args={[0.09, 0.016, 0.016]} />
              <meshStandardMaterial color="#334155" metalness={0.4} roughness={0.3} />
            </mesh>
          </group>
        )}
        {/* Cute 3D Golden Crown for Monthly Top Saver ("Vua Giữ Tiền") */}
        {hasCrown && (
          <group position={[0, isKid ? 0.48 : 0.44, 0]}>
            <mesh>
              <cylinderGeometry args={[0.17, 0.13, 0.14, 6]} />
              <meshStandardMaterial
                color="#facc15"
                emissive="#f59e0b"
                emissiveIntensity={0.3}
                metalness={0.75}
                roughness={0.2}
              />
            </mesh>
            {[0, 1, 2, 3].map((i) => {
              const a = (i / 4) * Math.PI * 2;
              return (
                <mesh key={i} position={[Math.cos(a) * 0.14, 0.09, Math.sin(a) * 0.14]}>
                  <sphereGeometry args={[0.032, 6, 6]} />
                  <meshStandardMaterial color="#fef08a" emissive="#facc15" emissiveIntensity={0.45} />
                </mesh>
              );
            })}
          </group>
        )}

        {/* Crisp solid-background Speech Bubble (no backdrop-blur for 60fps mobile!) */}
        {speechText && (
          <Html position={[0, 0.85, 0]} center zIndexRange={[18, 0]}>
            <div className="pointer-events-none max-w-[190px] px-3 py-1.5 rounded-2xl bg-white/95 text-slate-800 text-[11px] font-bold leading-snug text-center shadow-lg border border-slate-200/90 will-change-transform">
              {speechText}
            </div>
          </Html>
        )}
      </group>
    </group>
  );
}
