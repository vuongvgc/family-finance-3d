import { useRef, useState, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { formatShortVND } from '../../../types/finance';

interface RoomStationProps {
  position: [number, number, number];
  rotation?: [number, number, number];
  labelPosition?: [number, number, number];
  emoji: string;
  label: string;
  amount: number;
  accentColor: string;
  isSelected: boolean;
  onSelect: () => void;
  children: ReactNode;
}

export function RoomStation({
  position,
  rotation = [0, 0, 0],
  labelPosition = [0, 1.85, 0],
  emoji,
  label,
  amount,
  accentColor,
  isSelected,
  onSelect,
  children,
}: RoomStationProps) {
  const [hovered, setHovered] = useState(false);
  const animRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const group = animRef.current;
    if (!group) return;
    const targetScale = isSelected ? 1.08 : hovered ? 1.04 : 1;
    const curScale = group.scale.x;
    const scaleDiff = Math.abs(curScale - targetScale);

    if (!isSelected && !hovered && scaleDiff < 0.001 && Math.abs(group.position.y) < 0.001) {
      return;
    }

    if (scaleDiff >= 0.001) {
      group.scale.setScalar(THREE.MathUtils.lerp(curScale, targetScale, 0.14));
    }
    group.position.y = isSelected
      ? Math.sin(clock.getElapsedTime() * 3.5) * 0.04
      : THREE.MathUtils.lerp(group.position.y, 0, 0.14);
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
      {/* Subtle floor highlight ring */}
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.92, 1.06, 32]} />
        <meshStandardMaterial
          color={accentColor}
          emissive={accentColor}
          emissiveIntensity={isSelected ? 0.55 : hovered ? 0.3 : 0.08}
          transparent
          opacity={isSelected ? 0.85 : hovered ? 0.55 : 0.25}
        />
      </mesh>

      <group ref={animRef}>{children}</group>

      <Html position={labelPosition} center zIndexRange={[10, 0]}>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelect();
          }}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full shadow-md border will-change-transform transition-transform whitespace-nowrap cursor-pointer ${
            isSelected
              ? 'bg-slate-900 text-white border-slate-700 scale-110'
              : 'bg-white/95 text-slate-800 border-slate-200/80 hover:scale-105'
          }`}
        >
          <span className="text-sm">{emoji}</span>
          <span className="text-xs font-bold">{label}</span>
          <span
            className="text-[11px] font-extrabold px-1.5 py-0.5 rounded-full text-white"
            style={{ backgroundColor: accentColor }}
          >
            {formatShortVND(amount)}
          </span>
        </button>
      </Html>
    </group>
  );
}
