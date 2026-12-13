import { useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { formatShortVND, type DreamGoal } from '../../types/finance';
import { playSparkleSound } from '../../lib/soundEffects';

interface WiniePiggyBank3DProps {
  position: [number, number, number];
  rotationY?: number;
  balance: number;
  goal: DreamGoal;
  alwaysShowLabel?: boolean;
  onOpen: () => void;
}

/**
 * Interactive 3D Piggy Bank for Winie's personal savings!
 * Grows chubbier and turns golden with a tiny crown as Winie approaches her goal.
 */
export function WiniePiggyBank3D({
  position,
  rotationY = 0.45,
  balance,
  goal,
  alwaysShowLabel = false,
  onOpen,
}: WiniePiggyBank3DProps) {
  const groupRef = useRef<THREE.Group>(null);
  const coinRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);

  const pct = Math.min(100, Math.round((balance / Math.max(1, goal.target)) * 100));
  const isGold = pct >= 100;
  const bodyColor = isGold ? '#fbbf24' : pct >= 70 ? '#f472b6' : '#f9a8d4';
  const snoutColor = isGold ? '#f59e0b' : '#f472b6';
  const chubbyScale = 0.88 + (pct / 100) * 0.24;

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (groupRef.current) {
      const targetScale = chubbyScale * (hovered ? 1.09 : 1);
      groupRef.current.scale.lerp(
        new THREE.Vector3(targetScale, targetScale, targetScale),
        0.12
      );
      groupRef.current.position.y = position[1] + Math.sin(t * 2.2) * 0.035;
    }
    if (coinRef.current) {
      coinRef.current.rotation.y = t * 2.6;
      coinRef.current.position.y = 0.96 + Math.sin(t * 3.1) * 0.06;
    }
  });

  return (
    <group
      ref={groupRef}
      position={position}
      rotation={[0, rotationY, 0]}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
      onClick={(e) => {
        e.stopPropagation();
        playSparkleSound();
        onOpen();
      }}
    >
      {/* Cute grass/stone coaster pad */}
      <mesh position={[0, 0.03, 0]} receiveShadow>
        <cylinderGeometry args={[0.58, 0.64, 0.06, 20]} />
        <meshStandardMaterial color="#fde68a" roughness={0.65} />
      </mesh>

      {/* Chubby Piggy Body */}
      <mesh position={[0, 0.42, 0]} scale={[1.18, 0.94, 0.92]} castShadow receiveShadow>
        <sphereGeometry args={[0.38, 22, 18]} />
        <meshStandardMaterial
          color={bodyColor}
          roughness={isGold ? 0.25 : 0.35}
          metalness={isGold ? 0.45 : 0.06}
        />
      </mesh>

      {/* Snout */}
      <mesh position={[0.42, 0.41, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.13, 0.15, 0.14, 16]} />
        <meshStandardMaterial color={snoutColor} roughness={0.4} />
      </mesh>
      {/* Nostrils */}
      <mesh position={[0.495, 0.42, 0.045]}>
        <sphereGeometry args={[0.022, 8, 8]} />
        <meshStandardMaterial color="#831843" />
      </mesh>
      <mesh position={[0.495, 0.42, -0.045]}>
        <sphereGeometry args={[0.022, 8, 8]} />
        <meshStandardMaterial color="#831843" />
      </mesh>

      {/* Cute Eyes */}
      <mesh position={[0.31, 0.54, 0.16]}>
        <sphereGeometry args={[0.04, 10, 10]} />
        <meshStandardMaterial color="#1e293b" roughness={0.2} />
      </mesh>
      <mesh position={[0.31, 0.54, -0.16]}>
        <sphereGeometry args={[0.04, 10, 10]} />
        <meshStandardMaterial color="#1e293b" roughness={0.2} />
      </mesh>

      {/* Rosy Cheeks */}
      <mesh position={[0.3, 0.44, 0.24]}>
        <sphereGeometry args={[0.045, 8, 8]} />
        <meshStandardMaterial color="#fb7185" roughness={0.7} />
      </mesh>
      <mesh position={[0.3, 0.44, -0.24]}>
        <sphereGeometry args={[0.045, 8, 8]} />
        <meshStandardMaterial color="#fb7185" roughness={0.7} />
      </mesh>

      {/* Floppy Ears */}
      <mesh position={[0.17, 0.72, 0.19]} rotation={[0.35, 0.2, -0.35]} castShadow>
        <coneGeometry args={[0.1, 0.18, 12]} />
        <meshStandardMaterial color={snoutColor} roughness={0.4} />
      </mesh>
      <mesh position={[0.17, 0.72, -0.19]} rotation={[-0.35, -0.2, -0.35]} castShadow>
        <coneGeometry args={[0.1, 0.18, 12]} />
        <meshStandardMaterial color={snoutColor} roughness={0.4} />
      </mesh>

      {/* 4 Stubby Legs */}
      {(
        [
          [0.2, 0.13, 0.18],
          [0.2, 0.13, -0.18],
          [-0.2, 0.13, 0.18],
          [-0.2, 0.13, -0.18],
        ] as [number, number, number][]
      ).map((pos, i) => (
        <mesh key={i} position={pos} castShadow>
          <cylinderGeometry args={[0.065, 0.055, 0.18, 10]} />
          <meshStandardMaterial color={snoutColor} roughness={0.45} />
        </mesh>
      ))}

      {/* Curly Tail */}
      <mesh position={[-0.45, 0.48, 0]} rotation={[0, Math.PI / 2, 0.3]}>
        <torusGeometry args={[0.065, 0.022, 8, 16, Math.PI * 1.5]} />
        <meshStandardMaterial color={snoutColor} roughness={0.4} />
      </mesh>

      {/* Coin Slot on Top */}
      <mesh position={[-0.02, 0.77, 0]}>
        <boxGeometry args={[0.2, 0.03, 0.045]} />
        <meshStandardMaterial color="#475569" roughness={0.5} />
      </mesh>

      {/* Floating Spinning Gold Coin */}
      <mesh ref={coinRef} position={[-0.02, 0.96, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.11, 0.11, 0.03, 18]} />
        <meshStandardMaterial
          color="#facc15"
          emissive="#f59e0b"
          emissiveIntensity={0.35}
          metalness={0.7}
          roughness={0.2}
        />
      </mesh>

      {/* Royal Crown at 100% */}
      {isGold && (
        <mesh position={[0.16, 0.83, 0]} castShadow>
          <cylinderGeometry args={[0.11, 0.08, 0.11, 6]} />
          <meshStandardMaterial color="#fde047" metalness={0.75} roughness={0.2} />
        </mesh>
      )}

      {/* Floating Label Pill */}
      {(hovered || alwaysShowLabel) && (
        <Html position={[0, 1.35, 0]} center distanceFactor={13} zIndexRange={[10, 0]}>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              playSparkleSound();
              onOpen();
            }}
            className="whitespace-nowrap px-2.5 py-1 rounded-full bg-white/95 backdrop-blur-md border border-pink-300 shadow-lg text-[11px] font-extrabold text-pink-700 hover:bg-pink-50 cursor-pointer flex items-center gap-1"
          >
            <span>{isGold ? '👑🐷' : '🐷'}</span>
            <span>Heo Winie</span>
            <span className="text-amber-600">{formatShortVND(balance)}</span>
          </button>
        </Html>
      )}
    </group>
  );
}
