import { Suspense, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Float, Html, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { GlbModel } from './GlbModel';
import { playCoinSound } from '../../lib/soundEffects';
import { formatShortVND } from '../../types/finance';

interface InteractiveModelProps {
  position: [number, number, number];
  rotation?: [number, number, number];
  isSelected: boolean;
  onSelect: () => void;
}

function useHoverBounce(isSelected: boolean, hovered: boolean) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const group = ref.current;
    if (!group) return;
    const targetScale = isSelected ? 1.08 : hovered ? 1.04 : 1;
    const curScale = group.scale.x;
    const scaleDiff = Math.abs(curScale - targetScale);

    // Zero matrix updates when building/vehicle is idle at rest!
    if (!isSelected && !hovered && scaleDiff < 0.001 && Math.abs(group.position.y) < 0.001) {
      return;
    }

    if (scaleDiff >= 0.001) {
      group.scale.setScalar(THREE.MathUtils.lerp(curScale, targetScale, 0.14));
    }
    if (isSelected) {
      group.position.y = Math.sin(clock.getElapsedTime() * 3.2) * 0.04;
    } else {
      group.position.y = THREE.MathUtils.lerp(group.position.y, 0, 0.14);
    }
  });
  return ref;
}

/**
 * 1. NGÔI NHÀ (Kenney Suburban House GLB + Heo đất Tiết kiệm)
 */
export function CozyHouse({
  position,
  rotation = [0, 0, 0],
  isSelected,
  onSelect,
  savingsRatio = 0.2,
  totalSavings = 0,
}: InteractiveModelProps & { savingsRatio?: number; totalSavings?: number }) {
  const [hovered, setHovered] = useState(false);
  const [piggyMsg, setPiggyMsg] = useState<string | null>(null);
  const piggyRef = useRef<THREE.Group>(null);
  const piggyHopUntil = useRef(0);
  const animRef = useHoverBounce(isSelected, hovered);
  const piggyScale = 0.85 + Math.min(savingsRatio, 1) * 0.5;
  const basePiggyY = 0.25 * piggyScale;

  useFrame(({ clock }) => {
    const p = piggyRef.current;
    if (!p) return;
    const t = clock.getElapsedTime();
    if (t < piggyHopUntil.current) {
      p.position.y = basePiggyY + Math.abs(Math.sin(t * 15)) * 0.22;
    } else if (Math.abs(p.position.y - basePiggyY) > 0.002) {
      p.position.y = THREE.MathUtils.lerp(p.position.y, basePiggyY, 0.16);
    }
  });

  return (
    <group
      position={position}
      rotation={rotation}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
    >
      <group ref={animRef}>
        <Suspense fallback={null}>
          <GlbModel url="/models/city-suburban/house.glb" targetSize={2.75} />
        </Suspense>

        {/* Interactive 3D Piggy Bank on front lawn (tap to jingle coins & preview savings!) */}
        <group
          ref={piggyRef}
          position={[1.2, basePiggyY, 1.05]}
          scale={piggyScale * 0.88}
          rotation={[0, -0.45, 0]}
          onClick={(e) => {
            e.stopPropagation();
            piggyHopUntil.current = performance.now() / 1000 + 0.65;
            playCoinSound();
            setPiggyMsg(`🐷 Bỏ heo: ${formatShortVND(totalSavings)}`);
            setTimeout(() => setPiggyMsg(null), 2400);
          }}
        >
          <mesh castShadow scale={[1.25, 0.95, 0.95]}>
            <sphereGeometry args={[0.26, 20, 20]} />
            <meshStandardMaterial color="#f472b6" roughness={0.35} />
          </mesh>
          <mesh position={[0.31, -0.02, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.09, 0.1, 0.09, 16]} />
            <meshStandardMaterial color="#f9a8d4" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.24, 0]}>
            <boxGeometry args={[0.14, 0.03, 0.04]} />
            <meshStandardMaterial color="#831843" />
          </mesh>
          <Float speed={3} floatIntensity={0.18} rotationIntensity={1}>
            <mesh position={[0, 0.48, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.1, 0.1, 0.03, 18]} />
              <meshStandardMaterial color="#facc15" metalness={0.75} roughness={0.2} />
            </mesh>
          </Float>
          {piggyMsg && (
            <Html position={[0, 0.9, 0]} center zIndexRange={[18, 0]}>
              <div className="pointer-events-none px-2.5 py-1 rounded-full bg-pink-600 text-white text-[11px] font-extrabold shadow-lg whitespace-nowrap will-change-transform">
                {piggyMsg}
              </div>
            </Html>
          )}
        </group>
      </group>
    </group>
  );
}

/**
 * 2. XE Ô TÔ (Kenney Luxury SUV GLB)
 */
export function CuteCar({ position, rotation = [0, 0, 0], isSelected, onSelect }: InteractiveModelProps) {
  const [hovered, setHovered] = useState(false);
  const animRef = useHoverBounce(isSelected, hovered);

  return (
    <group
      position={position}
      rotation={rotation}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
    >
      <group ref={animRef}>
        <Suspense fallback={null}>
          <GlbModel url="/models/car/car.glb" targetSize={1.95} rotation={[0, Math.PI / 2, 0]} />
        </Suspense>
      </group>
    </group>
  );
}

/**
 * 3. XE MÁY (Glossy Stylized Vespa Scooter)
 */
export function CuteMotorbike({ position, rotation = [0, 0, 0], isSelected, onSelect }: InteractiveModelProps) {
  const [hovered, setHovered] = useState(false);
  const animRef = useHoverBounce(isSelected, hovered);

  return (
    <group
      position={position}
      rotation={rotation}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
    >
      <group ref={animRef}>
        <group scale={0.72}>
        <RoundedBox args={[0.66, 0.34, 0.34]} radius={0.12} position={[-0.22, 0.38, 0]} castShadow>
          <meshStandardMaterial color="#f43f5e" roughness={0.22} metalness={0.15} />
        </RoundedBox>
        <RoundedBox args={[0.45, 0.08, 0.32]} radius={0.03} position={[0.14, 0.22, 0]} castShadow>
          <meshStandardMaterial color="#fff1f2" roughness={0.4} />
        </RoundedBox>
        <RoundedBox args={[0.16, 0.56, 0.34]} radius={0.07} position={[0.38, 0.48, 0]} rotation={[0, 0, 0.22]} castShadow>
          <meshStandardMaterial color="#f43f5e" roughness={0.22} metalness={0.15} />
        </RoundedBox>
        <RoundedBox args={[0.48, 0.12, 0.28]} radius={0.06} position={[-0.18, 0.58, 0]} castShadow>
          <meshStandardMaterial color="#78350f" roughness={0.7} />
        </RoundedBox>
        <mesh position={[0.3, 0.78, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.035, 0.035, 0.54, 12]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.75} roughness={0.2} />
        </mesh>
        <mesh position={[0.42, 0.76, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.08, 0.08, 0.08, 16]} />
          <meshStandardMaterial color="#fef08a" emissive="#fde047" emissiveIntensity={0.85} />
        </mesh>
        {[-0.36, 0.42].map((x, idx) => (
          <group key={idx} position={[x, 0.16, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.16, 0.16, 0.1, 20]} />
              <meshStandardMaterial color="#1e293b" roughness={0.8} />
            </mesh>
            <mesh>
              <cylinderGeometry args={[0.08, 0.08, 0.11, 16]} />
              <meshStandardMaterial color="#e2e8f0" roughness={0.25} metalness={0.6} />
            </mesh>
          </group>
        ))}
        </group>
      </group>
    </group>
  );
}

/**
 * 4. CỬA HÀNG MUA SẮM (Kenney Commercial Shop GLB + Shopping Cart)
 */
export function MiniShop({ position, rotation = [0, 0, 0], isSelected, onSelect }: InteractiveModelProps) {
  const [hovered, setHovered] = useState(false);
  const animRef = useHoverBounce(isSelected, hovered);

  return (
    <group
      position={position}
      rotation={rotation}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
    >
      <group ref={animRef}>
        <Suspense fallback={null}>
          <GlbModel url="/models/city-commercial/shop.glb" targetSize={2.35} />
          <GlbModel url="/models/mini-market/shopping-cart.glb" position={[1.0, 0, 0.75]} rotation={[0, -0.5, 0]} targetSize={0.65} />
        </Suspense>
      </group>
    </group>
  );
}

/**
 * 5. THƯ VIỆN / GÓC HỌC TẬP (Kenney Commercial Library GLB + Floating Books)
 */
export function MiniLibrary({ position, rotation = [0, 0, 0], isSelected, onSelect }: InteractiveModelProps) {
  const [hovered, setHovered] = useState(false);
  const animRef = useHoverBounce(isSelected, hovered);

  return (
    <group
      position={position}
      rotation={rotation}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
    >
      <group ref={animRef}>
        <Suspense fallback={null}>
          <GlbModel url="/models/city-commercial/library.glb" targetSize={2.2} />
          <Float speed={2.2} floatIntensity={0.14} rotationIntensity={0.18}>
            <GlbModel url="/models/furniture/books.glb" position={[0, 2.15, 0]} targetSize={0.62} />
          </Float>
        </Suspense>
      </group>
    </group>
  );
}

/**
 * 6. GÓC DU LỊCH & ĂN CHƠI (Kenney Beach Parasol GLB + Suitcases + Floating Airplane)
 */
export function TravelCorner({ position, rotation = [0, 0, 0], isSelected, onSelect }: InteractiveModelProps) {
  const [hovered, setHovered] = useState(false);
  const animRef = useHoverBounce(isSelected, hovered);

  return (
    <group
      position={position}
      rotation={rotation}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
    >
      <group ref={animRef}>
        {/* Sandy Beach Pad */}
        <mesh position={[0, 0.05, 0]} receiveShadow>
          <cylinderGeometry args={[0.98, 1.04, 0.1, 28]} />
          <meshStandardMaterial color="#fde68a" roughness={0.85} />
        </mesh>

        <Suspense fallback={null}>
          <GlbModel url="/models/city-commercial/parasol.glb" position={[-0.2, 0.1, -0.15]} targetSize={1.45} />
          <GlbModel url="/models/holiday/present-a.glb" position={[0.4, 0.1, 0.3]} rotation={[0, -0.35, 0]} targetSize={0.5} />
        </Suspense>

        {/* Floating Mini Airplane */}
        <Float speed={2.6} floatIntensity={0.22} rotationIntensity={0.2}>
          <group position={[0.15, 1.85, 0.1]} rotation={[0, 0.45, 0.1]}>
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
              <capsuleGeometry args={[0.075, 0.36, 8, 12]} />
              <meshStandardMaterial color="#ffffff" roughness={0.25} metalness={0.2} />
            </mesh>
            <RoundedBox args={[0.14, 0.03, 0.56]} radius={0.015} position={[0, 0, 0]} castShadow>
              <meshStandardMaterial color="#0284c7" roughness={0.3} />
            </RoundedBox>
          </group>
        </Float>
      </group>
    </group>
  );
}

/**
 * 7. GÓC HẰNG NGÀY & GIẢI TRÍ (Cafe Table + Coffee Machine + Floating Cup)
 */
export function DailyCafeCorner({
  position,
  rotation = [0, 0, 0],
  isSelected,
  onSelect,
}: InteractiveModelProps) {
  const [hovered, setHovered] = useState(false);
  const animRef = useHoverBounce(isSelected, hovered);

  return (
    <group
      position={position}
      rotation={rotation}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
    >
      <group ref={animRef}>
        {/* Cozy Lavender Cafe Patio Pad */}
        <mesh position={[0, 0.05, 0]} receiveShadow>
          <cylinderGeometry args={[0.92, 0.98, 0.1, 28]} />
          <meshStandardMaterial color="#ddd6fe" roughness={0.8} />
        </mesh>

        <Suspense fallback={null}>
          <GlbModel url="/models/furniture/dining-table.glb" position={[0, 0.1, 0]} targetSize={1.15} />
          <GlbModel url="/models/furniture/coffee-machine.glb" position={[-0.18, 0.72, -0.06]} targetSize={0.45} />
        </Suspense>

        {/* Floating Coffee Cup */}
        <Float speed={2.5} floatIntensity={0.2} rotationIntensity={0.2}>
          <group position={[0.25, 1.55, 0.08]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.12, 0.095, 0.24, 16]} />
              <meshStandardMaterial color="#8b5cf6" roughness={0.3} />
            </mesh>
            <mesh position={[0, 0.13, 0]}>
              <cylinderGeometry args={[0.115, 0.115, 0.03, 16]} />
              <meshStandardMaterial color="#fef3c7" roughness={0.6} />
            </mesh>
          </group>
        </Float>
      </group>
    </group>
  );
}

/**
 * Real Kenney Stylized Tree
 */
export function StylizedTree({
  position,
  scale = 1,
}: {
  position: [number, number, number];
  scale?: number;
}) {
  return (
    <Suspense fallback={null}>
      <GlbModel
        url={scale >= 1 ? '/models/city-suburban/tree-large.glb' : '/models/city-suburban/tree-small.glb'}
        position={position}
        targetSize={1.55 * scale}
      />
    </Suspense>
  );
}
