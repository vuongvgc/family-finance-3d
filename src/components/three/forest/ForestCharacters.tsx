import { Suspense, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { FAMILY_MEMBERS } from '../../../types/finance';
import { ChibiCharacter } from '../ChibiCharacter';
import { GlbModel } from '../GlbModel';

const CHONG_MEMBER = FAMILY_MEMBERS.find((m) => m.id === 'chong')!;

/**
 * 🪓 Friendly Woodsman / Hunter (Bác Thợ Săn — Dad protecting Winie!)
 * Uses Kenney character-male-a + green fairytale feathered hat + cute wooden axe.
 */
export function WoodsmanHunter({
  position,
  isCheering,
  onTap,
}: {
  position: [number, number, number];
  isCheering: boolean;
  onTap: () => void;
}) {
  return (
    <group
      position={position}
      rotation={[0, 0.55, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onTap();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto';
      }}
    >
      <ChibiCharacter
        member={CHONG_MEMBER}
        actionState={isCheering ? 'cheer' : 'idle'}
        scale={0.92}
      />

      {/* Green Fairytale Woodsman Hat with Red Feather */}
      <group position={[0, 1.54, 0.02]} rotation={[-0.08, 0, -0.08]}>
        <mesh>
          <cylinderGeometry args={[0.38, 0.42, 0.06, 14]} />
          <meshStandardMaterial color="#15803d" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.14, -0.02]}>
          <coneGeometry args={[0.28, 0.34, 12]} />
          <meshStandardMaterial color="#166534" roughness={0.7} />
        </mesh>
        {/* Bright Red Feather tucked in hat */}
        <mesh position={[0.24, 0.24, 0.04]} rotation={[0.1, 0, -0.5]} scale={[0.35, 1.4, 0.25]}>
          <sphereGeometry args={[0.14, 8, 8]} />
          <meshStandardMaterial color="#ef4444" roughness={0.5} />
        </mesh>
      </group>

      {/* Cute Wooden Toy Axe held beside right hand */}
      <group position={[-0.48, 0.62, 0.2]} rotation={[0.3, 0.1, 0.25]}>
        <mesh>
          <cylinderGeometry args={[0.032, 0.038, 0.72, 8]} />
          <meshStandardMaterial color="#92400e" roughness={0.85} />
        </mesh>
        <RoundedBox args={[0.24, 0.18, 0.05]} radius={0.02} position={[0.1, 0.26, 0]}>
          <meshStandardMaterial color="#cbd5e1" metalness={0.65} roughness={0.25} />
        </RoundedBox>
      </group>

      {/* Cozy Firewood Log next to Woodsman */}
      <Suspense fallback={null}>
        <GlbModel url="/models/nature/log.glb" position={[-0.9, 0, -0.25]} rotation={[0, 0.4, 0]} targetSize={1.05} />
      </Suspense>
    </group>
  );
}

/**
 * 🐺 Prominent, Cute, Non-Scary Gray Wolf standing visibly beside the trail!
 * When the Woodsman shoos him (`isShooed`), he hops playfully back behind the bush.
 */
export function ProminentFriendlyWolf({
  position,
  isShooed,
  onTap,
}: {
  position: [number, number, number];
  isShooed: boolean;
  onTap: () => void;
}) {
  const ref = useRef<THREE.Group>(null);
  const tailRef = useRef<THREE.Mesh>(null);
  const giggleUntil = useRef(0);

  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    const t = clock.getElapsedTime();
    const isGiggling = t < giggleUntil.current;

    const targetX = isShooed ? position[0] + 1.65 : position[0];
    const targetZ = isShooed ? position[2] - 0.55 : position[2];
    g.position.x = THREE.MathUtils.lerp(g.position.x, targetX, 0.08);
    g.position.z = THREE.MathUtils.lerp(g.position.z, targetZ, 0.08);
    g.position.y =
      position[1] +
      (isShooed || isGiggling ? Math.abs(Math.sin(t * 15)) * 0.32 : Math.sin(t * 2.2) * 0.03);

    g.rotation.y = isShooed
      ? 1.1
      : isGiggling
        ? -0.8 + Math.sin(t * 12) * 0.4
        : -0.75 + Math.sin(t * 0.9) * 0.18;

    if (tailRef.current) {
      tailRef.current.rotation.z = Math.sin(t * (isGiggling ? 18 : 8)) * 0.45;
    }
  });

  return (
    <group>
      {/* Bush slightly behind the wolf */}
      <Suspense fallback={null}>
        <GlbModel
          url="/models/nature/plant_bush.glb"
          position={[position[0] + 1.15, 0, position[2] - 0.15]}
          targetSize={1.35}
        />
      </Suspense>

      <group
        ref={ref}
        position={position}
        scale={1.32}
        onClick={(e) => {
          e.stopPropagation();
          giggleUntil.current = performance.now() / 1000 + 1.3;
          onTap();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      >
        {/* Body */}
        <RoundedBox args={[0.44, 0.36, 0.66]} radius={0.11} position={[0, 0.32, 0]} castShadow>
          <meshStandardMaterial color="#64748b" roughness={0.75} />
        </RoundedBox>
        {/* Light Fluffy Chest */}
        <RoundedBox args={[0.32, 0.24, 0.24]} radius={0.08} position={[0, 0.28, 0.24]}>
          <meshStandardMaterial color="#e2e8f0" roughness={0.8} />
        </RoundedBox>
        {/* 4 Legs */}
        {[
          [-0.14, 0.11, 0.2],
          [0.14, 0.11, 0.2],
          [-0.14, 0.11, -0.2],
          [0.14, 0.11, -0.2],
        ].map(([x, y, z], i) => (
          <mesh key={i} position={[x, y, z]}>
            <cylinderGeometry args={[0.055, 0.05, 0.22, 8]} />
            <meshStandardMaterial color="#475569" roughness={0.8} />
          </mesh>
        ))}
        {/* Head */}
        <RoundedBox args={[0.4, 0.35, 0.36]} radius={0.11} position={[0, 0.58, 0.3]} castShadow>
          <meshStandardMaterial color="#64748b" roughness={0.75} />
        </RoundedBox>
        {/* Snout */}
        <RoundedBox args={[0.2, 0.14, 0.2]} radius={0.05} position={[0, 0.52, 0.5]}>
          <meshStandardMaterial color="#f1f5f9" roughness={0.7} />
        </RoundedBox>
        {/* Cute Nose */}
        <mesh position={[0, 0.56, 0.61]}>
          <sphereGeometry args={[0.048, 8, 8]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
        {/* Friendly Eyes */}
        <mesh position={[-0.1, 0.64, 0.47]}>
          <sphereGeometry args={[0.038, 8, 8]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
        <mesh position={[0.1, 0.64, 0.47]}>
          <sphereGeometry args={[0.038, 8, 8]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
        {/* Pointy Ears */}
        <mesh position={[-0.13, 0.83, 0.26]} rotation={[0, 0, 0.16]}>
          <coneGeometry args={[0.085, 0.22, 4]} />
          <meshStandardMaterial color="#475569" />
        </mesh>
        <mesh position={[0.13, 0.83, 0.26]} rotation={[0, 0, -0.16]}>
          <coneGeometry args={[0.085, 0.22, 4]} />
          <meshStandardMaterial color="#475569" />
        </mesh>
        {/* Wagging Fluffy Tail */}
        <mesh ref={tailRef} position={[0, 0.42, -0.4]} rotation={[-0.55, 0, 0]}>
          <capsuleGeometry args={[0.08, 0.26, 4, 8]} />
          <meshStandardMaterial color="#94a3b8" />
        </mesh>
      </group>
    </group>
  );
}

/**
 * 🐇 Adorable White Rabbit hopping playfully near the flower patch!
 */
export function HoppingWhiteRabbit({
  center,
  onTap,
}: {
  center: [number, number, number];
  onTap: () => void;
}) {
  const ref = useRef<THREE.Group>(null);
  const excitedUntil = useRef(0);

  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    const t = clock.getElapsedTime();
    const isExcited = t < excitedUntil.current;
    const angle = t * (isExcited ? 1.8 : 0.65);
    const r = 0.75;
    g.position.set(
      center[0] + Math.cos(angle) * r,
      center[1] + Math.abs(Math.sin(t * (isExcited ? 11 : 5))) * (isExcited ? 0.34 : 0.14),
      center[2] + Math.sin(angle) * r
    );
    g.rotation.y = Math.atan2(-Math.sin(angle), Math.cos(angle));
  });

  return (
    <group
      ref={ref}
      position={center}
      onClick={(e) => {
        e.stopPropagation();
        excitedUntil.current = performance.now() / 1000 + 1.3;
        onTap();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto';
      }}
    >
      {/* Plump White Body */}
      <mesh position={[0, 0.18, 0]} scale={[1, 0.9, 1.25]} castShadow>
        <sphereGeometry args={[0.18, 12, 12]} />
        <meshStandardMaterial color="#ffffff" roughness={0.65} />
      </mesh>
      {/* Head */}
      <mesh position={[0, 0.34, 0.16]} castShadow>
        <sphereGeometry args={[0.14, 12, 12]} />
        <meshStandardMaterial color="#ffffff" roughness={0.65} />
      </mesh>
      {/* Long Bunny Ears */}
      <mesh position={[-0.06, 0.54, 0.14]} rotation={[0.15, 0, 0.12]}>
        <capsuleGeometry args={[0.032, 0.18, 4, 8]} />
        <meshStandardMaterial color="#fbcfe8" roughness={0.6} />
      </mesh>
      <mesh position={[0.06, 0.54, 0.14]} rotation={[0.15, 0, -0.12]}>
        <capsuleGeometry args={[0.032, 0.18, 4, 8]} />
        <meshStandardMaterial color="#fbcfe8" roughness={0.6} />
      </mesh>
      {/* Pink Nose & Dark Eyes */}
      <mesh position={[0, 0.34, 0.3]}>
        <sphereGeometry args={[0.025, 6, 6]} />
        <meshStandardMaterial color="#f472b6" />
      </mesh>
      <mesh position={[-0.055, 0.38, 0.27]}>
        <sphereGeometry args={[0.022, 6, 6]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <mesh position={[0.055, 0.38, 0.27]}>
        <sphereGeometry args={[0.022, 6, 6]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      {/* Cotton Tail */}
      <mesh position={[0, 0.18, -0.22]}>
        <sphereGeometry args={[0.065, 8, 8]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
    </group>
  );
}

/**
 * 🌊 Sparkling Forest Stream + Storybook Wooden Bridge + 3 Swimming Golden Fish
 */
export function ForestStreamAndBridge({
  z = 0.75,
  onTapFish,
}: {
  z?: number;
  onTapFish: () => void;
}) {
  const fishGroupRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const fg = fishGroupRef.current;
    if (!fg) return;
    const t = clock.getElapsedTime();
    fg.children.forEach((fish, idx) => {
      const a = t * 1.1 + (idx * Math.PI * 2) / 3;
      const baseX = idx === 0 ? -3.1 : idx === 1 ? 3.2 : -1.8;
      const x = baseX + Math.cos(a) * 0.65;
      const dz = Math.sin(a) * 0.24;
      fish.position.set(x, 0.06 + Math.sin(t * 4 + idx) * 0.02, dz);
      fish.rotation.y = Math.atan2(-Math.sin(a) * 0.65, Math.cos(a) * 0.24);
    });
  });

  return (
    <group position={[0, 0, z]}>
      {/* Turquoise Stream Channel */}
      <mesh position={[0, 0.018, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[18.5, 1.35]} />
        <meshStandardMaterial color="#38bdf8" roughness={0.18} metalness={0.15} />
      </mesh>

      {/* Storybook Wooden Footbridge across the stream at x = 0 */}
      <group position={[0, 0.09, 0]}>
        <RoundedBox args={[2.1, 0.12, 1.75]} radius={0.04} castShadow receiveShadow>
          <meshStandardMaterial color="#b45309" roughness={0.85} />
        </RoundedBox>
        {/* Left & Right Wooden Handrails */}
        {[-0.98, 0.98].map((rx, i) => (
          <group key={i} position={[rx, 0.28, 0]}>
            <RoundedBox args={[0.08, 0.08, 1.75]} radius={0.02}>
              <meshStandardMaterial color="#92400e" roughness={0.85} />
            </RoundedBox>
            {[-0.72, 0, 0.72].map((pz, j) => (
              <mesh key={j} position={[0, -0.14, pz]}>
                <cylinderGeometry args={[0.04, 0.04, 0.34, 6]} />
                <meshStandardMaterial color="#78350f" />
              </mesh>
            ))}
          </group>
        ))}
      </group>

      {/* 3 Swimming Orange Fish */}
      <group
        ref={fishGroupRef}
        onClick={(e) => {
          e.stopPropagation();
          onTapFish();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      >
        {[0, 1, 2].map((i) => (
          <group key={i}>
            <mesh scale={[0.7, 0.75, 1.4]}>
              <sphereGeometry args={[0.12, 8, 8]} />
              <meshStandardMaterial color={i === 1 ? '#facc15' : '#fb923c'} roughness={0.3} />
            </mesh>
            <mesh position={[0, 0, -0.18]} rotation={[Math.PI / 2, 0, 0]}>
              <coneGeometry args={[0.08, 0.12, 4]} />
              <meshStandardMaterial color="#f97316" />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}

/**
 * 💨 Gentle Ghibli-style Chimney Smoke rising from Grandma's Cottage!
 */
const SMOKE_GEO = new THREE.SphereGeometry(0.18, 8, 8);
const SMOKE_MAT = new THREE.MeshBasicMaterial({
  color: '#ffffff',
  transparent: true,
  opacity: 0.65,
});

export function ChimneySmoke({ position }: { position: [number, number, number] }) {
  const ref = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    const t = clock.getElapsedTime();
    g.children.forEach((puff, idx) => {
      const p = ((t * 0.38 + idx * 0.25) % 1);
      puff.position.set(Math.sin(t + idx) * 0.18, p * 2.1, Math.cos(t * 0.7 + idx) * 0.12);
      const s = 0.45 + p * 1.15;
      puff.scale.setScalar(s);
    });
  });

  return (
    <group ref={ref} position={position}>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} geometry={SMOKE_GEO} material={SMOKE_MAT} />
      ))}
    </group>
  );
}
