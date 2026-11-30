import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { formatShortVND } from '../../../types/finance';

/**
 * Resets camera position & OrbitControls target cleanly when entering a room
 * inside the shared persistent WebGL <Canvas>.
 */
export function RoomCameraRig({
  cameraPos,
  minDistance = 4.8,
  maxDistance = 12,
}: {
  cameraPos: [number, number, number];
  minDistance?: number;
  maxDistance?: number;
}) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);

  useLayoutEffect(() => {
    camera.position.set(cameraPos[0], cameraPos[1], cameraPos[2]);
    camera.lookAt(0, 0, 0);
    if (controlsRef.current) {
      controlsRef.current.target.set(0, 0, 0);
      controlsRef.current.update();
    }
    invalidate();
  }, [camera, cameraPos, invalidate]);

  return (
    <OrbitControls
      ref={controlsRef}
      enablePan={false}
      minDistance={minDistance}
      maxDistance={maxDistance}
      minPolarAngle={Math.PI / 5}
      maxPolarAngle={Math.PI / 2.3}
    />
  );
}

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
