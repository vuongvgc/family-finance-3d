import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { ZoneId } from '../../types/finance';
import { IS_MOBILE_DEVICE } from '../../lib/devicePerf';

export interface BurstEvent {
  id: number;
  zone: ZoneId;
  isSavings: boolean;
  color: string;
}

const ZONE_COORDS: Record<ZoneId, [number, number, number]> = {
  home: [-0.7, 0.8, -1.35],
  daily: [3.55, 0.75, 0.85],
  car: [1.95, 0.5, 1.85],
  motorbike: [0.1, 0.45, 2.4],
  shopping: [2.6, 0.8, -1.25],
  education: [-3.35, 0.8, -0.7],
  travel: [-2.7, 0.7, 2.15],
};

const COIN_GEO = new THREE.CylinderGeometry(0.13, 0.13, 0.04, 12);
const GEM_GEO = new THREE.OctahedronGeometry(0.12, 0);
const RING_GEO = new THREE.RingGeometry(0.75, 0.95, 24);
const BURST_DUMMY = new THREE.Object3D();

export function TransactionBurst3D({ burst }: { burst: BurstEvent | null }) {
  if (!burst) return null;
  return <BurstInstance key={burst.id} burst={burst} />;
}

function BurstInstance({ burst }: { burst: BurstEvent }) {
  const startTime = useRef<number | null>(null);
  const finishedRef = useRef(false);
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const target = ZONE_COORDS[burst.zone];

  const particleMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: burst.isSavings ? '#facc15' : burst.color,
        emissive: burst.isSavings ? '#f59e0b' : burst.color,
        emissiveIntensity: 0.65,
        metalness: burst.isSavings ? 0.8 : 0.2,
        roughness: 0.2,
      }),
    [burst.isSavings, burst.color]
  );

  const particles = useMemo(() => {
    const baseCount = burst.isSavings ? 16 : 12;
    const count = IS_MOBILE_DEVICE ? Math.round(baseCount * 0.75) : baseCount;
    return Array.from({ length: count }).map((_, i) => {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const radius = 1.1 + Math.random() * 1.4;
      return {
        startX: target[0] + Math.cos(angle) * radius,
        startY: target[1] + 2.8 + Math.random() * 1.4,
        startZ: target[2] + Math.sin(angle) * radius,
        peakY: target[1] + 3.4 + Math.random() * 1.0,
        delay: i * 0.035,
      };
    });
  }, [burst.isSavings, target]);

  useFrame(({ clock }) => {
    if (finishedRef.current) return;
    if (startTime.current === null) {
      startTime.current = clock.getElapsedTime();
    }
    const elapsed = clock.getElapsedTime() - startTime.current;
    const duration = 1.45;

    if (elapsed > duration + 0.1) {
      if (meshRef.current) meshRef.current.visible = false;
      if (ringRef.current) ringRef.current.visible = false;
      finishedRef.current = true;
      return;
    }

    const mesh = meshRef.current;
    if (mesh) {
      for (let idx = 0; idx < particles.length; idx++) {
        const p = particles[idx];
        const t = Math.max(0, Math.min(1, (elapsed - p.delay) / 0.85));
        if (t <= 0 || elapsed > duration) {
          BURST_DUMMY.scale.setScalar(0);
          BURST_DUMMY.updateMatrix();
          mesh.setMatrixAt(idx, BURST_DUMMY.matrix);
          continue;
        }
        const ease = 1 - (1 - t) * (1 - t);
        BURST_DUMMY.position.set(
          THREE.MathUtils.lerp(p.startX, target[0], ease),
          (1 - t) * (1 - t) * p.startY + 2 * (1 - t) * t * p.peakY + t * t * target[1],
          THREE.MathUtils.lerp(p.startZ, target[2], ease)
        );
        BURST_DUMMY.rotation.set(elapsed * 4.5 + idx, elapsed * 8 + idx, 0);
        const scale = t > 0.8 ? (1 - t) * 5 : Math.min(1, t * 4);
        BURST_DUMMY.scale.setScalar(Math.max(0.01, scale));
        BURST_DUMMY.updateMatrix();
        mesh.setMatrixAt(idx, BURST_DUMMY.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }

    if (ringRef.current) {
      const rt = Math.max(0, Math.min(1, (elapsed - 0.35) / 0.8));
      ringRef.current.visible = rt > 0 && rt < 1;
      const s = 0.5 + rt * 2.4;
      ringRef.current.scale.set(s, s, 1);
      const mat = ringRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = (1 - rt) * 0.85;
    }
  });

  const geo = burst.isSavings ? COIN_GEO : GEM_GEO;

  return (
    <group>
      <instancedMesh
        ref={meshRef}
        args={[geo, particleMat, particles.length]}
        frustumCulled={false}
      />

      {/* Expanding Shockwave Ring on the ground */}
      <mesh
        ref={ringRef}
        geometry={RING_GEO}
        position={[target[0], 0.06, target[2]]}
        rotation={[-Math.PI / 2, 0, 0]}
        visible={false}
      >
        <meshBasicMaterial
          color={burst.isSavings ? '#facc15' : burst.color}
          transparent
          opacity={0.8}
        />
      </mesh>
    </group>
  );
}
