import { Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, useAnimations, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { SkeletonUtils } from 'three-stdlib';
import type { FamilyMember, MemberId } from '../../types/finance';

const MEMBER_MODEL_URL: Record<MemberId, string> = {
  family: '/models/mini-characters/character-female-a.glb',
  chong: '/models/mini-characters/character-male-a.glb',
  vo: '/models/mini-characters/character-female-a.glb',
  winie: '/models/mini-characters/character-female-c.glb',
  ngoai: '/models/mini-characters/character-female-e.glb',
  noi: '/models/mini-characters/character-male-e.glb',
};

// Preload all 5 CC0 Kenney Mini Characters for instant stage & island display
for (const url of new Set(Object.values(MEMBER_MODEL_URL))) {
  useGLTF.preload(url);
}

/**
 * Little Red Riding Hood 3D Fairytale Costume for Winie:
 * - Crimson pointed hood with soft white lace rim framing her face
 * - Flowing red cape with golden collar clasp
 * - Woven picnic basket with red apple & bread loaf for Grandma!
 */
function RedRidingHoodCostume() {
  return (
    <group>
      {/* Flowing Red Cape draped around shoulders & back */}
      <mesh position={[0, 0.56, -0.04]} rotation={[0.08, 0, 0]} castShadow>
        <cylinderGeometry args={[0.24, 0.44, 0.56, 14, 1, true, Math.PI * 0.22, Math.PI * 1.56]} />
        <meshStandardMaterial color="#dc2626" roughness={0.65} side={THREE.DoubleSide} />
      </mesh>
      {/* Cape Shoulder Collar Mantle */}
      <mesh position={[0, 0.82, -0.02]} rotation={[0.08, 0, 0]}>
        <cylinderGeometry args={[0.22, 0.34, 0.14, 14]} />
        <meshStandardMaterial color="#ef4444" roughness={0.6} />
      </mesh>
      {/* Golden Clasp Tie at front neck */}
      <mesh position={[0, 0.83, 0.21]}>
        <sphereGeometry args={[0.055, 10, 10]} />
        <meshStandardMaterial color="#facc15" metalness={0.65} roughness={0.25} />
      </mesh>

      {/* Crimson Pointed Riding Hood wrapping head (open in front so face is bright & clear!) */}
      <group position={[0, 1.24, -0.03]}>
        {/* Hood Dome covering back, top, and sides */}
        <mesh rotation={[0, Math.PI, 0]} castShadow>
          <sphereGeometry args={[0.45, 16, 14, -Math.PI * 0.65, Math.PI * 1.3, 0, Math.PI * 0.72]} />
          <meshStandardMaterial color="#dc2626" roughness={0.6} side={THREE.DoubleSide} />
        </mesh>
        {/* Cute Pointed Fairytale Hood Tip at the back */}
        <mesh position={[0, 0.08, -0.44]} rotation={[-1.25, 0, 0]}>
          <coneGeometry args={[0.2, 0.36, 10]} />
          <meshStandardMaterial color="#b91c1c" roughness={0.65} />
        </mesh>
        {/* Soft White Lace Rim framing the face */}
        <mesh position={[0, 0.04, 0.14]} rotation={[0.18, 0, 0]}>
          <torusGeometry args={[0.37, 0.038, 8, 20, Math.PI * 1.25]} />
          <meshStandardMaterial color="#fff1f2" roughness={0.7} />
        </mesh>
      </group>

      {/* Woven Picnic Basket with Red Apple & Baguette (beside Winie's hand!) */}
      <group position={[-0.5, 0.44, 0.16]} rotation={[0, 0.3, 0]}>
        {/* Basket Body */}
        <mesh castShadow>
          <cylinderGeometry args={[0.17, 0.13, 0.2, 12]} />
          <meshStandardMaterial color="#d97706" roughness={0.85} />
        </mesh>
        {/* Basket Rim */}
        <mesh position={[0, 0.1, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.165, 0.022, 6, 14]} />
          <meshStandardMaterial color="#b45309" roughness={0.8} />
        </mesh>
        {/* Curved Wicker Handle */}
        <mesh position={[0, 0.11, 0]}>
          <torusGeometry args={[0.15, 0.02, 6, 14, Math.PI]} />
          <meshStandardMaterial color="#92400e" roughness={0.8} />
        </mesh>
        {/* Red Napkin Cloth */}
        <mesh position={[0, 0.11, 0]}>
          <cylinderGeometry args={[0.15, 0.14, 0.03, 10]} />
          <meshStandardMaterial color="#fecdd3" roughness={0.75} />
        </mesh>
        {/* Shiny Red Apple */}
        <mesh position={[0.05, 0.16, 0.03]}>
          <sphereGeometry args={[0.055, 10, 10]} />
          <meshStandardMaterial color="#ef4444" roughness={0.25} />
        </mesh>
        {/* Warm Golden Bread Loaf */}
        <mesh position={[-0.05, 0.15, -0.02]} rotation={[0.3, 0.4, 0.5]}>
          <capsuleGeometry args={[0.038, 0.09, 4, 8]} />
          <meshStandardMaterial color="#f59e0b" roughness={0.7} />
        </mesh>
      </group>
    </group>
  );
}

/** Warm fairytale knitted shawl for Grandma (Bà Ngoại) */
function GrandmaShawl() {
  return (
    <group>
      <mesh position={[0, 0.78, -0.02]} rotation={[0.06, 0, 0]}>
        <cylinderGeometry args={[0.24, 0.36, 0.18, 14]} />
        <meshStandardMaterial color="#a855f7" roughness={0.75} />
      </mesh>
      <mesh position={[0, 0.77, 0.22]}>
        <sphereGeometry args={[0.045, 8, 8]} />
        <meshStandardMaterial color="#fde047" metalness={0.5} roughness={0.3} />
      </mesh>
    </group>
  );
}

/** Cute pastel ribbon bow for Mom (Vợ) */
function MomHairBow() {
  return (
    <group position={[0.24, 1.54, 0.06]} rotation={[0, 0.2, -0.35]}>
      <mesh position={[-0.06, 0, 0]} scale={[1.2, 0.7, 0.5]}>
        <sphereGeometry args={[0.07, 8, 8]} />
        <meshStandardMaterial color="#f43f5e" roughness={0.45} />
      </mesh>
      <mesh position={[0.06, 0, 0]} scale={[1.2, 0.7, 0.5]}>
        <sphereGeometry args={[0.07, 8, 8]} />
        <meshStandardMaterial color="#f43f5e" roughness={0.45} />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.038, 8, 8]} />
        <meshStandardMaterial color="#fda4af" roughness={0.4} />
      </mesh>
    </group>
  );
}

/**
 * Properly rigged Kenney Mini Character using SkeletonUtils.clone + useAnimations
 * (fixes SkinnedMesh T-pose and plays smooth 'idle' & 'emote-yes' animations!).
 */
function KenneyCharacterMesh({
  memberId,
  actionState,
}: {
  memberId: MemberId;
  actionState: 'idle' | 'walk' | 'cheer';
}) {
  const modelRef = useRef<THREE.Group>(null);
  const url = MEMBER_MODEL_URL[memberId];
  const { scene, animations } = useGLTF(url);

  const clonedScene = useMemo(() => {
    const clone = SkeletonUtils.clone(scene);
    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
      }
    });
    return clone;
  }, [scene]);

  const { actions } = useAnimations(animations, modelRef);

  useEffect(() => {
    const idle = actions['idle'];
    const walk = actions['walk'] || idle;
    const cheer = actions['emote-yes'] || actions['jump'] || idle;
    const target = actionState === 'walk' ? walk : actionState === 'cheer' ? cheer : idle;
    if (!target) return;

    Object.values(actions).forEach((a) => {
      if (a && a !== target) a.fadeOut(0.18);
    });
    target.reset().fadeIn(0.18).play();

    return () => {
      target.fadeOut(0.15);
    };
  }, [actions, actionState]);

  // Raw Kenney Mini Character height is ~0.776 -> scale 2.15 brings it to ~1.67 matching stage & island!
  return (
    <group ref={modelRef} scale={2.15}>
      <primitive object={clonedScene} />
    </group>
  );
}

interface ChibiCharacterProps {
  member: FamilyMember;
  isSelected?: boolean;
  actionState?: 'idle' | 'walk' | 'cheer';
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
  actionState,
  hasCrown = false,
  speechText = null,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  onClick,
}: ChibiCharacterProps) {
  const groupRef = useRef<THREE.Group>(null);
  const resolvedAction: 'idle' | 'walk' | 'cheer' =
    actionState ?? (isSelected ? 'cheer' : 'idle');

  useFrame(({ clock }) => {
    const group = groupRef.current;
    if (!group) return;
    const t = clock.getElapsedTime();
    const targetScale = scale * member.heightScale * (isSelected ? 1.1 : 1);
    const curScale = group.scale.x;
    if (Math.abs(curScale - targetScale) > 0.001) {
      group.scale.setScalar(THREE.MathUtils.lerp(curScale, targetScale, 0.12));
    }

    const bounce =
      resolvedAction === 'cheer'
        ? Math.abs(Math.sin(t * 4.2)) * 0.09
        : resolvedAction === 'walk'
          ? Math.abs(Math.sin(t * 10)) * 0.04
          : 0;
    const targetY = position[1] + bounce;
    if (Math.abs(group.position.y - targetY) > 0.001) {
      group.position.y = THREE.MathUtils.lerp(group.position.y, targetY, 0.16);
    }
  });

  const isWinie = member.id === 'winie';
  const isNgoai = member.id === 'ngoai';
  const isVo = member.id === 'vo';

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
      {/* Pre-built CC0 Kenney Mini Character with SkeletonUtils + Animations */}
      <Suspense fallback={null}>
        <KenneyCharacterMesh memberId={member.id} actionState={resolvedAction} />
      </Suspense>

      {/* Fairytale Accessories */}
      {isWinie && <RedRidingHoodCostume />}
      {isNgoai && <GrandmaShawl />}
      {isVo && <MomHairBow />}

      {/* Cute 3D Golden Crown for Monthly Top Saver ("Vua Giữ Tiền") */}
      {hasCrown && (
        <group position={[0, isWinie ? 1.78 : 1.72, 0]}>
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
        <Html position={[0, 2.22, 0]} center zIndexRange={[18, 0]}>
          <div className="pointer-events-none w-max max-w-[205px] px-3 py-1.5 rounded-2xl bg-white/95 text-slate-800 text-[11px] font-bold leading-snug text-center shadow-lg border border-slate-200/90 will-change-transform">
            {speechText}
          </div>
        </Html>
      )}
    </group>
  );
}
