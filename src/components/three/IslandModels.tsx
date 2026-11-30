import { useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Float, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';

interface InteractiveModelProps {
  position: [number, number, number];
  rotation?: [number, number, number];
  isSelected: boolean;
  onSelect: () => void;
}

function useHoverBounce(isSelected: boolean, hovered: boolean) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const targetScale = isSelected ? 1.07 : hovered ? 1.04 : 1;
    ref.current.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.12);
    if (isSelected) {
      ref.current.position.y = Math.sin(clock.getElapsedTime() * 3.2) * 0.04;
    } else {
      ref.current.position.y = THREE.MathUtils.lerp(ref.current.position.y, 0, 0.12);
    }
  });
  return ref;
}

/**
 * 1. NGÔI NHÀ (Nhà ở + Ăn uống + Heo đất Tiết kiệm + Nợ)
 */
export function CozyHouse({
  position,
  rotation = [0, 0, 0],
  isSelected,
  onSelect,
  savingsRatio = 0.2,
}: InteractiveModelProps & { savingsRatio?: number }) {
  const [hovered, setHovered] = useState(false);
  const animRef = useHoverBounce(isSelected, hovered);
  const piggyScale = 0.85 + Math.min(savingsRatio, 1) * 0.5;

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
        {/* Foundation */}
        <RoundedBox args={[2.35, 0.22, 1.95]} radius={0.06} position={[0, 0.11, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#cbd5e1" roughness={0.85} />
        </RoundedBox>

        {/* Main warm cream walls */}
        <RoundedBox args={[2.15, 1.35, 1.75]} radius={0.08} position={[0, 0.88, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#fff7ed" roughness={0.65} />
        </RoundedBox>

        {/* Terracotta Pitched Roof (2 sloped planes + gable prism) */}
        <group position={[0, 1.85, 0]}>
          <mesh position={[0, 0.1, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <coneGeometry args={[1.72, 1.05, 4]} />
            <meshStandardMaterial color="#f97316" roughness={0.6} />
          </mesh>
        </group>

        {/* Chimney */}
        <RoundedBox args={[0.28, 0.65, 0.28]} radius={0.04} position={[0.62, 2.05, -0.35]} castShadow>
          <meshStandardMaterial color="#ea580c" roughness={0.75} />
        </RoundedBox>

        {/* Chimney smoke puffs */}
        <Float speed={2} floatIntensity={0.25} rotationIntensity={0}>
          <mesh position={[0.62, 2.58, -0.35]}>
            <sphereGeometry args={[0.14, 12, 12]} />
            <meshStandardMaterial color="#ffffff" transparent opacity={0.8} roughness={1} />
          </mesh>
          <mesh position={[0.74, 2.82, -0.38]}>
            <sphereGeometry args={[0.1, 12, 12]} />
            <meshStandardMaterial color="#ffffff" transparent opacity={0.65} roughness={1} />
          </mesh>
        </Float>

        {/* Wooden Front Door */}
        <RoundedBox args={[0.48, 0.8, 0.08]} radius={0.04} position={[0, 0.6, 0.88]} castShadow>
          <meshStandardMaterial color="#9a3412" roughness={0.6} />
        </RoundedBox>
        <mesh position={[0.14, 0.58, 0.94]}>
          <sphereGeometry args={[0.04, 10, 10]} />
          <meshStandardMaterial color="#fde047" metalness={0.5} roughness={0.3} />
        </mesh>

        {/* Glowing warm windows */}
        {[-0.64, 0.64].map((x) => (
          <group key={x} position={[x, 0.92, 0.88]}>
            <RoundedBox args={[0.46, 0.46, 0.07]} radius={0.04}>
              <meshStandardMaterial color="#f8fafc" roughness={0.5} />
            </RoundedBox>
            <mesh position={[0, 0, 0.02]}>
              <boxGeometry args={[0.36, 0.36, 0.05]} />
              <meshStandardMaterial
                color="#fef08a"
                emissive="#fde047"
                emissiveIntensity={0.45}
                roughness={0.2}
              />
            </mesh>
            {/* Window sill */}
            <RoundedBox args={[0.52, 0.07, 0.14]} radius={0.02} position={[0, -0.25, 0.04]}>
              <meshStandardMaterial color="#fb923c" roughness={0.6} />
            </RoundedBox>
          </group>
        ))}

        {/* Cute 3D Piggy Bank on front lawn (grows with savings!) */}
        <group position={[-1.35, 0.28 * piggyScale, 0.72]} scale={piggyScale} rotation={[0, 0.45, 0]}>
          {/* Body */}
          <mesh castShadow scale={[1.25, 0.95, 0.95]}>
            <sphereGeometry args={[0.26, 20, 20]} />
            <meshStandardMaterial color="#f472b6" roughness={0.45} />
          </mesh>
          {/* Snout */}
          <mesh position={[0.31, -0.02, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.09, 0.1, 0.09, 16]} />
            <meshStandardMaterial color="#f9a8d4" roughness={0.5} />
          </mesh>
          {/* Coin slot on back */}
          <mesh position={[0, 0.24, 0]}>
            <boxGeometry args={[0.14, 0.03, 0.04]} />
            <meshStandardMaterial color="#831843" />
          </mesh>
          {/* Golden coin hovering above piggy */}
          <Float speed={3} floatIntensity={0.18} rotationIntensity={1}>
            <mesh position={[0, 0.48, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.1, 0.1, 0.03, 18]} />
              <meshStandardMaterial color="#facc15" metalness={0.6} roughness={0.25} />
            </mesh>
          </Float>
        </group>
      </group>
    </group>
  );
}

/**
 * 2. XE Ô TÔ (Pastel SUV / Hatchback)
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
        {/* Lower chassis */}
        <RoundedBox args={[1.65, 0.46, 0.92]} radius={0.12} position={[0, 0.4, 0]} castShadow>
          <meshStandardMaterial color="#38bdf8" roughness={0.35} metalness={0.1} />
        </RoundedBox>

        {/* Upper cabin */}
        <RoundedBox args={[0.96, 0.42, 0.8]} radius={0.12} position={[-0.1, 0.78, 0]} castShadow>
          <meshStandardMaterial color="#7dd3fc" roughness={0.35} metalness={0.1} />
        </RoundedBox>

        {/* Windshield & side glass */}
        <RoundedBox args={[0.88, 0.28, 0.83]} radius={0.06} position={[-0.1, 0.78, 0]}>
          <meshStandardMaterial color="#1e293b" roughness={0.15} metalness={0.5} />
        </RoundedBox>
        <RoundedBox args={[1.0, 0.28, 0.7]} radius={0.06} position={[-0.1, 0.78, 0]}>
          <meshStandardMaterial color="#1e293b" roughness={0.15} metalness={0.5} />
        </RoundedBox>

        {/* Headlights */}
        <mesh position={[0.82, 0.44, 0.28]}>
          <sphereGeometry args={[0.08, 12, 12]} />
          <meshStandardMaterial color="#fef08a" emissive="#fde047" emissiveIntensity={0.8} />
        </mesh>
        <mesh position={[0.82, 0.44, -0.28]}>
          <sphereGeometry args={[0.08, 12, 12]} />
          <meshStandardMaterial color="#fef08a" emissive="#fde047" emissiveIntensity={0.8} />
        </mesh>

        {/* Taillights */}
        <mesh position={[-0.82, 0.44, 0.28]}>
          <boxGeometry args={[0.05, 0.1, 0.14]} />
          <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={0.5} />
        </mesh>
        <mesh position={[-0.82, 0.44, -0.28]}>
          <boxGeometry args={[0.05, 0.1, 0.14]} />
          <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={0.5} />
        </mesh>

        {/* 4 Wheels */}
        {[
          [0.5, 0.2, 0.46],
          [0.5, 0.2, -0.46],
          [-0.5, 0.2, 0.46],
          [-0.5, 0.2, -0.46],
        ].map(([x, y, z], idx) => (
          <group key={idx} position={[x, y, z]} rotation={[Math.PI / 2, 0, 0]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.2, 0.2, 0.14, 20]} />
              <meshStandardMaterial color="#1e293b" roughness={0.8} />
            </mesh>
            <mesh>
              <cylinderGeometry args={[0.1, 0.1, 0.15, 16]} />
              <meshStandardMaterial color="#e2e8f0" roughness={0.3} metalness={0.4} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}

/**
 * 3. XE MÁY (Cute Vespa-style Scooter)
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
        {/* Rear body */}
        <RoundedBox args={[0.66, 0.34, 0.34]} radius={0.12} position={[-0.22, 0.38, 0]} castShadow>
          <meshStandardMaterial color="#f43f5e" roughness={0.35} />
        </RoundedBox>

        {/* Floorboard */}
        <RoundedBox args={[0.45, 0.08, 0.32]} radius={0.03} position={[0.14, 0.22, 0]} castShadow>
          <meshStandardMaterial color="#fff1f2" roughness={0.5} />
        </RoundedBox>

        {/* Front shield */}
        <RoundedBox args={[0.16, 0.56, 0.34]} radius={0.07} position={[0.38, 0.48, 0]} rotation={[0, 0, 0.22]} castShadow>
          <meshStandardMaterial color="#f43f5e" roughness={0.35} />
        </RoundedBox>

        {/* Leather Seat */}
        <RoundedBox args={[0.48, 0.12, 0.28]} radius={0.06} position={[-0.18, 0.58, 0]} castShadow>
          <meshStandardMaterial color="#78350f" roughness={0.75} />
        </RoundedBox>

        {/* Handlebar */}
        <mesh position={[0.3, 0.78, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.035, 0.035, 0.54, 12]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.5} roughness={0.3} />
        </mesh>

        {/* Round Headlight */}
        <mesh position={[0.42, 0.76, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.08, 0.08, 0.08, 16]} />
          <meshStandardMaterial color="#fef08a" emissive="#fde047" emissiveIntensity={0.85} />
        </mesh>

        {/* Front & Rear Wheels */}
        {[-0.36, 0.42].map((x, idx) => (
          <group key={idx} position={[x, 0.16, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.16, 0.16, 0.1, 20]} />
              <meshStandardMaterial color="#1e293b" roughness={0.8} />
            </mesh>
            <mesh>
              <cylinderGeometry args={[0.08, 0.08, 0.11, 16]} />
              <meshStandardMaterial color="#e2e8f0" roughness={0.3} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}

/**
 * 4. CỬA HÀNG MUA SẮM (Mini Boutique Shop)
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
        {/* Base */}
        <RoundedBox args={[1.8, 0.18, 1.5]} radius={0.05} position={[0, 0.09, 0]} receiveShadow castShadow>
          <meshStandardMaterial color="#e2e8f0" roughness={0.8} />
        </RoundedBox>

        {/* Main pink/cream boutique body */}
        <RoundedBox args={[1.65, 1.25, 1.35]} radius={0.08} position={[0, 0.8, 0]} castShadow>
          <meshStandardMaterial color="#fdf2f8" roughness={0.6} />
        </RoundedBox>

        {/* Roof parapet */}
        <RoundedBox args={[1.76, 0.22, 1.46]} radius={0.06} position={[0, 1.48, 0]} castShadow>
          <meshStandardMaterial color="#ec4899" roughness={0.5} />
        </RoundedBox>

        {/* Striped Awning */}
        {[-0.6, -0.3, 0, 0.3, 0.6].map((x, idx) => (
          <RoundedBox
            key={x}
            args={[0.28, 0.08, 0.48]}
            radius={0.02}
            position={[x, 1.12, 0.82]}
            rotation={[0.32, 0, 0]}
            castShadow
          >
            <meshStandardMaterial color={idx % 2 === 0 ? '#ec4899' : '#ffffff'} roughness={0.55} />
          </RoundedBox>
        ))}

        {/* Big display window */}
        <RoundedBox args={[0.82, 0.65, 0.08]} radius={0.04} position={[-0.28, 0.6, 0.68]}>
          <meshStandardMaterial
            color="#bae6fd"
            emissive="#7dd3fc"
            emissiveIntensity={0.25}
            roughness={0.15}
          />
        </RoundedBox>

        {/* Door */}
        <RoundedBox args={[0.42, 0.78, 0.08]} radius={0.04} position={[0.45, 0.56, 0.68]}>
          <meshStandardMaterial color="#db2777" roughness={0.5} />
        </RoundedBox>

        {/* Floating Shopping Bag Roof Sign */}
        <Float speed={2.2} floatIntensity={0.14} rotationIntensity={0.15}>
          <group position={[0, 1.98, 0.1]}>
            <RoundedBox args={[0.44, 0.46, 0.22]} radius={0.06} castShadow>
              <meshStandardMaterial color="#f43f5e" roughness={0.4} />
            </RoundedBox>
            <mesh position={[0, 0.26, 0]}>
              <torusGeometry args={[0.12, 0.028, 8, 20, Math.PI]} />
              <meshStandardMaterial color="#fde047" roughness={0.35} />
            </mesh>
          </group>
        </Float>
      </group>
    </group>
  );
}

/**
 * 5. THƯ VIỆN / GÓC HỌC TẬP (Giáo Dục)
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
        <RoundedBox args={[1.65, 0.16, 1.35]} radius={0.05} position={[0, 0.08, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#cbd5e1" roughness={0.8} />
        </RoundedBox>
        <RoundedBox args={[1.5, 1.15, 1.2]} radius={0.08} position={[0, 0.72, 0]} castShadow>
          <meshStandardMaterial color="#eef2ff" roughness={0.6} />
        </RoundedBox>
        {/* Indigo Roof */}
        <RoundedBox args={[1.65, 0.24, 1.34]} radius={0.06} position={[0, 1.38, 0]} castShadow>
          <meshStandardMaterial color="#6366f1" roughness={0.5} />
        </RoundedBox>
        {/* Big Arched Window */}
        <RoundedBox args={[0.92, 0.56, 0.08]} radius={0.05} position={[0, 0.75, 0.6]}>
          <meshStandardMaterial color="#c7d2fe" emissive="#818cf8" emissiveIntensity={0.3} />
        </RoundedBox>
        {/* Floating Stack of Books on Roof */}
        <Float speed={2.2} floatIntensity={0.14} rotationIntensity={0.18}>
          <group position={[0, 1.82, 0]}>
            <RoundedBox args={[0.52, 0.12, 0.36]} radius={0.02} position={[0, 0, 0]} castShadow>
              <meshStandardMaterial color="#f59e0b" />
            </RoundedBox>
            <RoundedBox args={[0.46, 0.12, 0.32]} radius={0.02} position={[0.02, 0.12, 0]} rotation={[0, 0.2, 0]} castShadow>
              <meshStandardMaterial color="#38bdf8" />
            </RoundedBox>
          </group>
        </Float>
      </group>
    </group>
  );
}

/**
 * 6. GÓC DU LỊCH & ĂN CHƠI (Bãi biển mini + Máy bay)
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
          <cylinderGeometry args={[0.95, 1.0, 0.1, 24]} />
          <meshStandardMaterial color="#fde68a" roughness={0.85} />
        </mesh>
        {/* Turquoise Beach Umbrella */}
        <mesh position={[-0.15, 0.65, -0.15]} castShadow>
          <cylinderGeometry args={[0.035, 0.035, 1.3, 10]} />
          <meshStandardMaterial color="#f8fafc" />
        </mesh>
        <mesh position={[-0.15, 1.25, -0.15]} castShadow>
          <coneGeometry args={[0.68, 0.32, 8]} />
          <meshStandardMaterial color="#06b6d4" roughness={0.5} />
        </mesh>
        {/* Red Suitcase */}
        <RoundedBox args={[0.38, 0.48, 0.2]} radius={0.05} position={[0.38, 0.3, 0.25]} rotation={[0, -0.35, 0]} castShadow>
          <meshStandardMaterial color="#f43f5e" roughness={0.4} />
        </RoundedBox>
        {/* Floating Mini Airplane */}
        <Float speed={2.6} floatIntensity={0.22} rotationIntensity={0.2}>
          <group position={[0.15, 1.85, 0.1]} rotation={[0, 0.45, 0.1]}>
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
              <capsuleGeometry args={[0.075, 0.36, 8, 12]} />
              <meshStandardMaterial color="#ffffff" roughness={0.3} />
            </mesh>
            <RoundedBox args={[0.14, 0.03, 0.56]} radius={0.015} position={[0, 0, 0]} castShadow>
              <meshStandardMaterial color="#0284c7" />
            </RoundedBox>
          </group>
        </Float>
      </group>
    </group>
  );
}

/**
 * Stylized fluffy low-poly tree
 */
export function StylizedTree({
  position,
  scale = 1,
}: {
  position: [number, number, number];
  scale?: number;
}) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.35, 0]} castShadow>
        <cylinderGeometry args={[0.08, 0.12, 0.7, 10]} />
        <meshStandardMaterial color="#92400e" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.92, 0]} castShadow>
        <dodecahedronGeometry args={[0.44, 1]} />
        <meshStandardMaterial color="#22c55e" roughness={0.75} />
      </mesh>
      <mesh position={[0.18, 1.15, 0.1]} castShadow>
        <dodecahedronGeometry args={[0.28, 1]} />
        <meshStandardMaterial color="#4ade80" roughness={0.75} />
      </mesh>
    </group>
  );
}
