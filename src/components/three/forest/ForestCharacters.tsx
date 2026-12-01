import { Suspense, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { FAMILY_MEMBERS } from '../../../types/finance';
import { ChibiCharacter } from '../ChibiCharacter';
import { GlbModel } from '../GlbModel';

const CHONG_MEMBER = FAMILY_MEMBERS.find((m) => m.id === 'chong')!;

/**
 * Shared invisible material for 2.5x enlarged toddler touch hitboxes
 * so 3-year-old fingers never miss small animals, flowers, or fish!
 */
export const TODDLER_HITBOX_GEO = new THREE.SphereGeometry(0.75, 8, 8);
export const TODDLER_HITBOX_MAT = new THREE.MeshBasicMaterial({
  transparent: true,
  opacity: 0,
  depthWrite: false,
});

function SleepZzzBadge({ y = 0.85 }: { y?: number }) {
  return (
    <Html position={[0, y, 0]} center zIndexRange={[12, 0]}>
      <div className="pointer-events-none px-1.5 py-0.5 rounded-full bg-indigo-950/85 text-amber-200 text-xs font-black shadow-sm will-change-transform">
        💤
      </div>
    </Html>
  );
}

/**
 * 🪓 Friendly Woodsman / Hunter (Bác Thợ Săn — Dad protecting Winie!)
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
      {/* Generous toddler touch hitbox */}
      <mesh position={[0, 0.85, 0]} scale={1.3} geometry={TODDLER_HITBOX_GEO} material={TODDLER_HITBOX_MAT} />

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
        <mesh position={[0.24, 0.24, 0.04]} rotation={[0.1, 0, -0.5]} scale={[0.35, 1.4, 0.25]}>
          <sphereGeometry args={[0.14, 8, 8]} />
          <meshStandardMaterial color="#ef4444" roughness={0.5} />
        </mesh>
      </group>

      {/* Cute Wooden Toy Axe */}
      <group position={[-0.48, 0.62, 0.2]} rotation={[0.3, 0.1, 0.25]}>
        <mesh>
          <cylinderGeometry args={[0.032, 0.038, 0.72, 8]} />
          <meshStandardMaterial color="#92400e" roughness={0.85} />
        </mesh>
        <RoundedBox args={[0.24, 0.18, 0.05]} radius={0.02} position={[0.1, 0.26, 0]}>
          <meshStandardMaterial color="#cbd5e1" metalness={0.65} roughness={0.25} />
        </RoundedBox>
      </group>

      <Suspense fallback={null}>
        <GlbModel url="/models/nature/log.glb" position={[-0.9, 0, -0.25]} rotation={[0, 0.4, 0]} targetSize={1.05} />
      </Suspense>
    </group>
  );
}

/**
 * 🐺 Prominent, Cute, Non-Scary Gray Wolf (sleeps peacefully with 💤 at night!)
 */
export function ProminentFriendlyWolf({
  position,
  isShooed,
  isSleeping = false,
  onTap,
}: {
  position: [number, number, number];
  isShooed: boolean;
  isSleeping?: boolean;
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

    if (isSleeping) {
      g.position.y = THREE.MathUtils.lerp(g.position.y, position[1] - 0.08, 0.1);
      g.rotation.y = -0.75;
      if (tailRef.current) tailRef.current.rotation.z = 0;
      return;
    }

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
          if (!isSleeping) giggleUntil.current = performance.now() / 1000 + 1.3;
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
        <mesh position={[0, 0.45, 0.1]} scale={1.1} geometry={TODDLER_HITBOX_GEO} material={TODDLER_HITBOX_MAT} />
        {isSleeping && <SleepZzzBadge y={1.05} />}

        <RoundedBox args={[0.44, 0.36, 0.66]} radius={0.11} position={[0, 0.32, 0]} castShadow>
          <meshStandardMaterial color="#64748b" roughness={0.75} />
        </RoundedBox>
        <RoundedBox args={[0.32, 0.24, 0.24]} radius={0.08} position={[0, 0.28, 0.24]}>
          <meshStandardMaterial color="#e2e8f0" roughness={0.8} />
        </RoundedBox>
        {!isSleeping &&
          [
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
        <RoundedBox args={[0.4, 0.35, 0.36]} radius={0.11} position={[0, 0.58, 0.3]} castShadow>
          <meshStandardMaterial color="#64748b" roughness={0.75} />
        </RoundedBox>
        <RoundedBox args={[0.2, 0.14, 0.2]} radius={0.05} position={[0, 0.52, 0.5]}>
          <meshStandardMaterial color="#f1f5f9" roughness={0.7} />
        </RoundedBox>
        <mesh position={[0, 0.56, 0.61]}>
          <sphereGeometry args={[0.048, 8, 8]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
        <mesh position={[-0.1, 0.64, 0.47]} scale={isSleeping ? [1.2, 0.25, 1] : [1, 1, 1]}>
          <sphereGeometry args={[0.038, 8, 8]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
        <mesh position={[0.1, 0.64, 0.47]} scale={isSleeping ? [1.2, 0.25, 1] : [1, 1, 1]}>
          <sphereGeometry args={[0.038, 8, 8]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
        <mesh position={[-0.13, 0.83, 0.26]} rotation={[0, 0, 0.16]}>
          <coneGeometry args={[0.085, 0.22, 4]} />
          <meshStandardMaterial color="#475569" />
        </mesh>
        <mesh position={[0.13, 0.83, 0.26]} rotation={[0, 0, -0.16]}>
          <coneGeometry args={[0.085, 0.22, 4]} />
          <meshStandardMaterial color="#475569" />
        </mesh>
        <mesh ref={tailRef} position={[0, 0.42, -0.4]} rotation={[-0.55, 0, 0]}>
          <capsuleGeometry args={[0.08, 0.26, 4, 8]} />
          <meshStandardMaterial color="#94a3b8" />
        </mesh>
      </group>
    </group>
  );
}

/**
 * 🐇 Adorable White Rabbit (curls up to sleep with 💤 in Night Mode!)
 */
export function HoppingWhiteRabbit({
  center,
  isSleeping = false,
  onTap,
}: {
  center: [number, number, number];
  isSleeping?: boolean;
  onTap: () => void;
}) {
  const ref = useRef<THREE.Group>(null);
  const excitedUntil = useRef(0);

  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    if (isSleeping) {
      g.position.set(center[0], center[1], center[2]);
      return;
    }
    const t = clock.getElapsedTime();
    const isExcited = t < excitedUntil.current;
    const angle = t * (isExcited ? 1.8 : 0.65);
    const r = 0.72;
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
        if (!isSleeping) excitedUntil.current = performance.now() / 1000 + 1.3;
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
      <mesh position={[0, 0.3, 0]} scale={1.05} geometry={TODDLER_HITBOX_GEO} material={TODDLER_HITBOX_MAT} />
      {isSleeping && <SleepZzzBadge y={0.8} />}

      <mesh position={[0, 0.18, 0]} scale={[1.05, 0.9, 1.25]} castShadow>
        <sphereGeometry args={[0.19, 12, 12]} />
        <meshStandardMaterial color="#ffffff" roughness={0.65} />
      </mesh>
      <mesh position={[0, 0.34, 0.16]} castShadow>
        <sphereGeometry args={[0.14, 12, 12]} />
        <meshStandardMaterial color="#ffffff" roughness={0.65} />
      </mesh>
      <mesh position={[-0.06, 0.54, 0.14]} rotation={[isSleeping ? 0.65 : 0.15, 0, 0.12]}>
        <capsuleGeometry args={[0.032, 0.18, 4, 8]} />
        <meshStandardMaterial color="#fbcfe8" roughness={0.6} />
      </mesh>
      <mesh position={[0.06, 0.54, 0.14]} rotation={[isSleeping ? 0.65 : 0.15, 0, -0.12]}>
        <capsuleGeometry args={[0.032, 0.18, 4, 8]} />
        <meshStandardMaterial color="#fbcfe8" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.34, 0.3]}>
        <sphereGeometry args={[0.025, 6, 6]} />
        <meshStandardMaterial color="#f472b6" />
      </mesh>
      <mesh position={[-0.055, 0.38, 0.27]} scale={isSleeping ? [1.2, 0.25, 1] : [1, 1, 1]}>
        <sphereGeometry args={[0.022, 6, 6]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <mesh position={[0.055, 0.38, 0.27]} scale={isSleeping ? [1.2, 0.25, 1] : [1, 1, 1]}>
        <sphereGeometry args={[0.022, 6, 6]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <mesh position={[0, 0.18, -0.22]}>
        <sphereGeometry args={[0.065, 8, 8]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
    </group>
  );
}

/**
 * 🐸 Cute Green Frog sitting on a Lily Pad by the stream ("Ộp ộp! / Ribbit!")
 */
export function GreenStreamFrog({
  position,
  isSleeping = false,
  onTap,
}: {
  position: [number, number, number];
  isSleeping?: boolean;
  onTap: () => void;
}) {
  const frogRef = useRef<THREE.Group>(null);
  const jumpUntil = useRef(0);

  useFrame(({ clock }) => {
    const f = frogRef.current;
    if (!f) return;
    if (isSleeping) {
      f.position.y = 0.04;
      return;
    }
    const t = clock.getElapsedTime();
    f.position.y =
      t < jumpUntil.current ? 0.04 + Math.abs(Math.sin(t * 16)) * 0.45 : 0.04 + Math.abs(Math.sin(t * 2.5)) * 0.02;
  });

  return (
    <group
      position={position}
      onClick={(e) => {
        e.stopPropagation();
        if (!isSleeping) jumpUntil.current = performance.now() / 1000 + 0.9;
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
      <mesh position={[0, 0.25, 0]} scale={1.05} geometry={TODDLER_HITBOX_GEO} material={TODDLER_HITBOX_MAT} />

      {/* Green Lily Pad on stream surface */}
      <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.42, 16, 0, Math.PI * 1.85]} />
        <meshStandardMaterial color="#16a34a" roughness={0.75} />
      </mesh>

      <group ref={frogRef} position={[0, 0.04, 0]}>
        {isSleeping && <SleepZzzBadge y={0.68} />}
        <mesh position={[0, 0.15, 0]} scale={[1.15, 0.85, 1.1]} castShadow>
          <sphereGeometry args={[0.18, 12, 12]} />
          <meshStandardMaterial color="#22c55e" roughness={0.45} />
        </mesh>
        {/* Big Bulging Frog Eyes */}
        {[-0.09, 0.09].map((ex, i) => (
          <group key={i} position={[ex, 0.3, 0.08]}>
            <mesh>
              <sphereGeometry args={[0.065, 8, 8]} />
              <meshStandardMaterial color="#ffffff" />
            </mesh>
            <mesh position={[0, 0, 0.05]} scale={isSleeping ? [1.2, 0.25, 1] : [1, 1, 1]}>
              <sphereGeometry args={[0.032, 6, 6]} />
              <meshStandardMaterial color="#0f172a" />
            </mesh>
          </group>
        ))}
        {/* Cute Wide Smile Belly Patch */}
        <mesh position={[0, 0.13, 0.14]} scale={[0.9, 0.65, 0.5]}>
          <sphereGeometry args={[0.14, 8, 8]} />
          <meshStandardMaterial color="#bef264" />
        </mesh>
      </group>
    </group>
  );
}

/**
 * 🎹 5 Giant Pentatonic Rainbow Musical Mushrooms (C - D - E - G - A)
 * Every tap plays a harmonious marimba note + teaches Colors to 3-year-olds!
 */
export interface MusicMushroomSpec {
  noteIdx: number;
  vocabKey: string;
  color: string;
  pos: [number, number, number];
}

export const MUSIC_MUSHROOMS: MusicMushroomSpec[] = [
  { noteIdx: 0, vocabKey: 'music_red', color: '#ef4444', pos: [1.55, 0, 4.35] },
  { noteIdx: 1, vocabKey: 'music_orange', color: '#f97316', pos: [2.25, 0, 4.05] },
  { noteIdx: 2, vocabKey: 'music_yellow', color: '#eab308', pos: [2.95, 0, 3.65] },
  { noteIdx: 3, vocabKey: 'music_green', color: '#22c55e', pos: [3.55, 0, 3.15] },
  { noteIdx: 4, vocabKey: 'music_blue', color: '#3b82f6', pos: [4.05, 0, 2.5] },
];

function SingleMusicMushroom({
  spec,
  onPlay,
}: {
  spec: MusicMushroomSpec;
  onPlay: (spec: MusicMushroomSpec) => void;
}) {
  const ref = useRef<THREE.Group>(null);
  const pulseUntil = useRef(0);

  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    const t = clock.getElapsedTime();
    if (t < pulseUntil.current) {
      const s = 1 + Math.sin(t * 26) * 0.2;
      g.scale.set(s, 1 / Math.sqrt(s), s);
    } else if (Math.abs(g.scale.x - 1) > 0.002) {
      g.scale.setScalar(THREE.MathUtils.lerp(g.scale.x, 1, 0.2));
    }
  });

  return (
    <group
      position={spec.pos}
      onClick={(e) => {
        e.stopPropagation();
        pulseUntil.current = performance.now() / 1000 + 0.5;
        onPlay(spec);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto';
      }}
    >
      {/* Large toddler hitbox */}
      <mesh position={[0, 0.3, 0]} scale={0.75} geometry={TODDLER_HITBOX_GEO} material={TODDLER_HITBOX_MAT} />

      <group ref={ref}>
        {/* Cream Stem */}
        <mesh position={[0, 0.16, 0]} castShadow>
          <cylinderGeometry args={[0.11, 0.14, 0.32, 10]} />
          <meshStandardMaterial color="#fef3c7" roughness={0.7} />
        </mesh>
        {/* Plump Colorful Mushroom Cap */}
        <mesh position={[0, 0.34, 0]} scale={[1, 0.68, 1]} castShadow>
          <sphereGeometry args={[0.28, 14, 12]} />
          <meshStandardMaterial color={spec.color} emissive={spec.color} emissiveIntensity={0.2} roughness={0.35} />
        </mesh>
        {/* Cute White Polka Dot on top */}
        <mesh position={[0, 0.52, 0]}>
          <sphereGeometry args={[0.055, 8, 8]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
      </group>
    </group>
  );
}

export function RainbowMusicMushrooms({
  onPlayNote,
}: {
  onPlayNote: (spec: MusicMushroomSpec) => void;
}) {
  return (
    <group>
      {MUSIC_MUSHROOMS.map((spec) => (
        <SingleMusicMushroom key={spec.vocabKey} spec={spec} onPlay={onPlayNote} />
      ))}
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
      const baseX = idx === 0 ? -3.1 : idx === 1 ? 3.2 : 1.9;
      const x = baseX + Math.cos(a) * 0.55;
      const dz = Math.sin(a) * 0.24;
      fish.position.set(x, 0.06 + Math.sin(t * 4 + idx) * 0.02, dz);
      fish.rotation.y = Math.atan2(-Math.sin(a) * 0.55, Math.cos(a) * 0.24);
    });
  });

  return (
    <group position={[0, 0, z]}>
      <mesh position={[0, 0.018, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[18.5, 1.35]} />
        <meshStandardMaterial color="#38bdf8" roughness={0.18} metalness={0.15} />
      </mesh>

      {/* Storybook Wooden Footbridge */}
      <group position={[0, 0.09, 0]}>
        <RoundedBox args={[2.1, 0.12, 1.75]} radius={0.04} castShadow receiveShadow>
          <meshStandardMaterial color="#b45309" roughness={0.85} />
        </RoundedBox>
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

      {/* Generous hitbox over fish areas so 3-year-olds tap fish easily! */}
      <mesh
        position={[2.6, 0.2, 0]}
        scale={[1.8, 0.6, 0.9]}
        geometry={TODDLER_HITBOX_GEO}
        material={TODDLER_HITBOX_MAT}
        onClick={(e) => {
          e.stopPropagation();
          onTapFish();
        }}
      />
      <mesh
        position={[-3.1, 0.2, 0]}
        scale={[1.3, 0.6, 0.9]}
        geometry={TODDLER_HITBOX_GEO}
        material={TODDLER_HITBOX_MAT}
        onClick={(e) => {
          e.stopPropagation();
          onTapFish();
        }}
      />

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
            <mesh scale={[0.75, 0.8, 1.45]}>
              <sphereGeometry args={[0.13, 8, 8]} />
              <meshStandardMaterial color={i === 1 ? '#facc15' : '#fb923c'} roughness={0.3} />
            </mesh>
            <mesh position={[0, 0, -0.19]} rotation={[Math.PI / 2, 0, 0]}>
              <coneGeometry args={[0.085, 0.13, 4]} />
              <meshStandardMaterial color="#f97316" />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}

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
      const p = (t * 0.38 + idx * 0.25) % 1;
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
