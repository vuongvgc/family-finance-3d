import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Float, RoundedBox, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import { PARTICLE_SCALE } from '../../lib/devicePerf';
import {
  getSeasonMeta,
  type SeasonMeta,
  type SeasonPref,
  type SeasonType,
  type TimeOfDay,
} from '../../lib/worldMeta';

export { getSeasonMeta, type SeasonMeta };

const PARTICLE_DUMMY = new THREE.Object3D();
const PETAL_GEO = new THREE.PlaneGeometry(0.11, 0.08);
const LEAF_GEO = new THREE.PlaneGeometry(0.15, 0.1);
const SNOW_GEO = new THREE.IcosahedronGeometry(0.048, 0);
const SUNMOTE_GEO = new THREE.SphereGeometry(0.042, 6, 6);

const SPRING_COLORS = ['#fda4af', '#f9a8d4', '#fbcfe8', '#fde047'];
const AUTUMN_COLORS = ['#f59e0b', '#ea580c', '#dc2626', '#eab308'];

/**
 * Single-draw-call InstancedMesh seasonal particle physics:
 * - Spring: Drifting cherry/mai flower petals swaying in breeze
 * - Summer: Rising warm golden sun-motes / fireflies
 * - Autumn: Tumbling golden/orange/red falling leaves
 * - Winter: Softly drifting snowflakes
 */
function SeasonalFallingParticles3D({ season }: { season: SeasonType }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  const geometry = useMemo(() => {
    if (season === 'spring') return PETAL_GEO;
    if (season === 'autumn') return LEAF_GEO;
    if (season === 'winter') return SNOW_GEO;
    return SUNMOTE_GEO;
  }, [season]);

  const material = useMemo(() => {
    if (season === 'winter') {
      return new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9 });
    }
    if (season === 'summer') {
      return new THREE.MeshBasicMaterial({ color: '#fef08a', transparent: true, opacity: 0.78 });
    }
    return new THREE.MeshBasicMaterial({
      color: '#ffffff',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
    });
  }, [season]);

  useEffect(() => {
    return () => material.dispose();
  }, [material]);

  const particles = useMemo(() => {
    const baseCount =
      season === 'winter' ? 75 : season === 'autumn' ? 52 : season === 'spring' ? 46 : 30;
    const count = Math.max(14, Math.round(baseCount * PARTICLE_SCALE));
    return Array.from({ length: count }).map((_, idx) => ({
      x: (Math.random() - 0.5) * 10.5,
      z: (Math.random() - 0.5) * 9.0,
      phase: Math.random(),
      speed:
        season === 'winter'
          ? 0.14 + Math.random() * 0.12
          : season === 'autumn'
            ? 0.18 + Math.random() * 0.16
            : season === 'spring'
              ? 0.16 + Math.random() * 0.14
              : 0.08 + Math.random() * 0.08,
      swayAmp: season === 'summer' ? 0.35 : 0.65 + Math.random() * 0.55,
      swayFreq: 0.7 + Math.random() * 1.1,
      spin: 1.0 + Math.random() * 2.2,
      scale: 0.75 + Math.random() * 0.65,
      colorHex:
        season === 'spring'
          ? SPRING_COLORS[idx % SPRING_COLORS.length]
          : season === 'autumn'
            ? AUTUMN_COLORS[idx % AUTUMN_COLORS.length]
            : '#ffffff',
    }));
  }, [season]);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh || (season !== 'spring' && season !== 'autumn')) return;
    const c = new THREE.Color();
    for (let i = 0; i < particles.length; i++) {
      c.set(particles[i].colorHex);
      mesh.setColorAt(i, c);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [particles, season]);

  useFrame(({ clock }) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const t = clock.getElapsedTime();

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const prog = (t * p.speed + p.phase) % 1;

      if (season === 'summer') {
        // Warm golden motes gently floating upward
        const y = 0.35 + prog * 4.2;
        const x = p.x + Math.sin(t * p.swayFreq + p.phase * 6.28) * p.swayAmp;
        const z = p.z + Math.cos(t * p.swayFreq * 0.8 + p.phase * 6.28) * p.swayAmp;
        const pulse = p.scale * (0.65 + Math.sin(t * 3 + p.phase * 10) * 0.35);
        PARTICLE_DUMMY.position.set(x, y, z);
        PARTICLE_DUMMY.rotation.set(0, 0, 0);
        PARTICLE_DUMMY.scale.setScalar(pulse);
      } else {
        // Drifting downward (petals, leaves, snow)
        const y = 5.2 - prog * 5.0;
        const windDrift = season === 'winter' ? 0.35 : 0.7;
        const x =
          p.x + Math.sin(t * p.swayFreq + p.phase * 6.28) * p.swayAmp + prog * windDrift;
        const z = p.z + Math.cos(t * p.swayFreq * 0.7 + p.phase * 6.28) * (p.swayAmp * 0.6);
        PARTICLE_DUMMY.position.set(x, y, z);
        if (season === 'winter') {
          PARTICLE_DUMMY.rotation.set(t * 0.4, t * 0.5, 0);
        } else {
          PARTICLE_DUMMY.rotation.set(
            t * p.spin,
            t * p.spin * 0.8 + p.phase * 6.28,
            Math.sin(t * 2 + p.phase) * 0.9
          );
        }
        PARTICLE_DUMMY.scale.setScalar(p.scale);
      }

      PARTICLE_DUMMY.updateMatrix();
      mesh.setMatrixAt(i, PARTICLE_DUMMY.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={meshRef}
      key={season}
      args={[geometry, material, particles.length]}
      frustumCulled={false}
    />
  );
}

/** 3D Vietnamese National Flag (Cờ đỏ sao vàng) */
function VietnamFlag({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 1.05, 0]} castShadow>
        <cylinderGeometry args={[0.03, 0.04, 2.1, 10]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.6} roughness={0.3} />
      </mesh>
      <mesh position={[0, 2.14, 0]}>
        <sphereGeometry args={[0.06, 12, 12]} />
        <meshStandardMaterial color="#facc15" metalness={0.6} roughness={0.25} />
      </mesh>
      <Float speed={3} floatIntensity={0.04} rotationIntensity={0.08}>
        <group position={[0.42, 1.82, 0]}>
          <RoundedBox args={[0.8, 0.52, 0.04]} radius={0.015} castShadow>
            <meshStandardMaterial color="#dc2626" roughness={0.5} />
          </RoundedBox>
          <mesh position={[0, 0, 0.03]}>
            <octahedronGeometry args={[0.14, 0]} />
            <meshStandardMaterial color="#facc15" emissive="#f59e0b" emissiveIntensity={0.4} />
          </mesh>
          <mesh position={[0, 0, -0.03]}>
            <octahedronGeometry args={[0.14, 0]} />
            <meshStandardMaterial color="#facc15" emissive="#f59e0b" emissiveIntensity={0.4} />
          </mesh>
        </group>
      </Float>
    </group>
  );
}

/** Glowing Hanging Lantern (Lồng đèn đỏ Tết / Trung Thu) */
function GlowingLantern({
  position,
  color = '#ef4444',
}: {
  position: [number, number, number];
  color?: string;
}) {
  return (
    <Float speed={2.2} floatIntensity={0.12} rotationIntensity={0.12}>
      <group position={position}>
        <mesh castShadow scale={[1, 1.15, 1]}>
          <sphereGeometry args={[0.2, 16, 16]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.55} />
        </mesh>
        <mesh position={[0, 0.23, 0]}>
          <cylinderGeometry args={[0.08, 0.08, 0.05, 12]} />
          <meshStandardMaterial color="#facc15" metalness={0.5} />
        </mesh>
        <mesh position={[0, -0.25, 0]}>
          <cylinderGeometry args={[0.03, 0.06, 0.14, 10]} />
          <meshStandardMaterial color="#facc15" />
        </mesh>
      </group>
    </Float>
  );
}

/** Blossoming Mai (yellow), Đào (pink), or Autumn Maple Tree */
function BlossomTree({
  position,
  blossomColor,
}: {
  position: [number, number, number];
  blossomColor: string;
}) {
  return (
    <group position={position}>
      <mesh position={[0, 0.45, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.11, 0.9, 10]} />
        <meshStandardMaterial color="#78350f" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.14, 0]} castShadow>
        <cylinderGeometry args={[0.24, 0.18, 0.28, 16]} />
        <meshStandardMaterial color="#dc2626" roughness={0.55} />
      </mesh>
      <mesh position={[0, 1.05, 0]} castShadow>
        <dodecahedronGeometry args={[0.45, 1]} />
        <meshStandardMaterial color={blossomColor} roughness={0.6} />
      </mesh>
      <mesh position={[0.24, 1.25, 0.12]} castShadow>
        <dodecahedronGeometry args={[0.26, 1]} />
        <meshStandardMaterial color={blossomColor} roughness={0.6} />
      </mesh>
      <mesh position={[-0.22, 1.18, -0.1]} castShadow>
        <dodecahedronGeometry args={[0.24, 1]} />
        <meshStandardMaterial color={blossomColor} roughness={0.6} />
      </mesh>
    </group>
  );
}

/** 🌸 SPRING PROPS: Colorful blooming wildflower patches along the garden */
function SpringLandscapeProps({ showExtraTree }: { showExtraTree: boolean }) {
  const flowerBeds: Array<{ pos: [number, number, number]; color: string }> = [
    { pos: [-3.4, 0.05, 1.2], color: '#f472b6' },
    { pos: [-3.1, 0.05, 1.55], color: '#facc15' },
    { pos: [-1.45, 0.05, 1.15], color: '#c084fc' },
    { pos: [3.2, 0.05, 0.65], color: '#fb7185' },
    { pos: [3.5, 0.05, 0.95], color: '#fde047' },
    { pos: [-2.6, 0.05, 2.75], color: '#f472b6' },
  ];

  return (
    <group>
      {showExtraTree && <BlossomTree position={[-2.05, 0, -0.3]} blossomColor="#f9a8d4" />}
      {flowerBeds.map((f, idx) => (
        <group key={idx} position={f.pos}>
          <mesh position={[0, 0.08, 0]}>
            <cylinderGeometry args={[0.02, 0.025, 0.16, 6]} />
            <meshStandardMaterial color="#16a34a" />
          </mesh>
          <mesh position={[0, 0.18, 0]}>
            <dodecahedronGeometry args={[0.1, 0]} />
            <meshStandardMaterial color={f.color} roughness={0.5} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** ☀️ SUMMER PROPS: Glowing golden sun in the sky + blooming sunflowers */
function SummerLandscapeProps({ isNight }: { isNight: boolean }) {
  const sunflowers: Array<[number, number, number]> = [
    [-3.35, 0, 1.35],
    [-3.05, 0, 1.65],
    [3.3, 0, 0.75],
    [-1.4, 0, 1.1],
  ];

  return (
    <group>
      {!isNight && (
        <Float speed={0.8} floatIntensity={0.2} rotationIntensity={0}>
          <group position={[5.4, 6.2, -7.2]}>
            <mesh>
              <sphereGeometry args={[0.72, 20, 20]} />
              <meshStandardMaterial
                color="#fef08a"
                emissive="#facc15"
                emissiveIntensity={1.15}
                roughness={0.2}
              />
            </mesh>
            <mesh>
              <sphereGeometry args={[1.05, 16, 16]} />
              <meshBasicMaterial color="#fde047" transparent opacity={0.2} depthWrite={false} />
            </mesh>
          </group>
        </Float>
      )}
      {sunflowers.map(([x, y, z], idx) => (
        <group key={idx} position={[x, y, z]}>
          <mesh position={[0, 0.24, 0]} castShadow>
            <cylinderGeometry args={[0.025, 0.032, 0.48, 6]} />
            <meshStandardMaterial color="#15803d" />
          </mesh>
          <mesh position={[0, 0.5, 0]} rotation={[0.25, idx * 0.8, 0]}>
            <cylinderGeometry args={[0.14, 0.14, 0.04, 12]} />
            <meshStandardMaterial color="#facc15" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.51, 0.02]} rotation={[0.25, idx * 0.8, 0]}>
            <cylinderGeometry args={[0.075, 0.075, 0.045, 10]} />
            <meshStandardMaterial color="#78350f" roughness={0.85} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** 🍂 AUTUMN PROPS: Warm maple/amber leaf piles & cute autumn mushrooms */
function AutumnLandscapeProps({ showExtraTrees }: { showExtraTrees: boolean }) {
  const leafPiles: Array<{ pos: [number, number, number]; color: string; s: number }> = [
    { pos: [-3.2, 0.04, 1.3], color: '#f59e0b', s: 1.0 },
    { pos: [-1.5, 0.04, 1.2], color: '#ea580c', s: 0.85 },
    { pos: [3.2, 0.04, 0.85], color: '#dc2626', s: 0.95 },
    { pos: [2.7, 0.04, -0.4], color: '#f59e0b', s: 0.8 },
  ];

  const mushrooms: Array<[number, number, number]> = [
    [-3.45, 0, 1.55],
    [3.45, 0, 1.15],
  ];

  return (
    <group>
      {showExtraTrees && (
        <>
          <BlossomTree position={[-2.05, 0, -0.3]} blossomColor="#f59e0b" />
          <BlossomTree position={[0.9, 0, -0.3]} blossomColor="#ea580c" />
        </>
      )}
      {leafPiles.map((lp, idx) => (
        <mesh key={idx} position={lp.pos} scale={[lp.s, 0.22, lp.s]}>
          <dodecahedronGeometry args={[0.32, 1]} />
          <meshStandardMaterial color={lp.color} roughness={0.9} />
        </mesh>
      ))}
      {mushrooms.map(([x, y, z], idx) => (
        <group key={idx} position={[x, y, z]}>
          <mesh position={[0, 0.1, 0]}>
            <cylinderGeometry args={[0.045, 0.06, 0.2, 8]} />
            <meshStandardMaterial color="#fef3c7" roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.22, 0]}>
            <sphereGeometry args={[0.14, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
            <meshStandardMaterial color="#dc2626" roughness={0.6} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** ❄️ WINTER PROPS: Snow drifts around the rim + frosted pine tree */
function WinterLandscapeProps({ showSnowman }: { showSnowman: boolean }) {
  const snowDrifts: Array<{ pos: [number, number, number]; s: [number, number, number] }> = [
    { pos: [-3.5, 0.03, 1.4], s: [0.65, 0.18, 0.5] },
    { pos: [3.4, 0.03, 0.85], s: [0.58, 0.16, 0.48] },
    { pos: [-2.6, 0.03, 2.85], s: [0.5, 0.14, 0.4] },
    { pos: [2.8, 0.03, -0.45], s: [0.55, 0.15, 0.45] },
  ];

  return (
    <group>
      {snowDrifts.map((d, idx) => (
        <mesh key={idx} position={d.pos} scale={d.s}>
          <sphereGeometry args={[0.85, 14, 10]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.8} />
        </mesh>
      ))}
      {showSnowman && (
        <group position={[0.85, 0, 0.35]} rotation={[0, -0.35, 0]}>
          <mesh position={[0, 0.28, 0]} castShadow>
            <sphereGeometry args={[0.3, 18, 18]} />
            <meshStandardMaterial color="#ffffff" roughness={0.7} />
          </mesh>
          <mesh position={[0, 0.68, 0]} castShadow>
            <sphereGeometry args={[0.21, 18, 18]} />
            <meshStandardMaterial color="#ffffff" roughness={0.7} />
          </mesh>
          <mesh position={[0, 0.68, 0.24]} rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.04, 0.16, 10]} />
            <meshStandardMaterial color="#f97316" />
          </mesh>
          <mesh position={[0, 0.96, 0]} castShadow>
            <coneGeometry args={[0.18, 0.3, 14]} />
            <meshStandardMaterial color="#dc2626" />
          </mesh>
          <mesh position={[0, 1.12, 0]}>
            <sphereGeometry args={[0.055, 10, 10]} />
            <meshStandardMaterial color="#ffffff" />
          </mesh>
        </group>
      )}
    </group>
  );
}

export function SeasonalDecorations({
  month,
  seasonOverride = 'auto',
  timeOfDay = 'day',
  ecoMode = false,
}: {
  month: number;
  seasonOverride?: SeasonPref;
  timeOfDay?: TimeOfDay;
  ecoMode?: boolean;
}) {
  const meta = getSeasonMeta(month, seasonOverride);
  const season = meta.season;

  return (
    <group>
      {/* 4-Season Falling / Floating Physics Particles (Petals, Sun-motes, Autumn Leaves, Snowflakes) */}
      {!ecoMode && <SeasonalFallingParticles3D season={season} />}

      {/* Subtle ambient sparkles */}
      {!ecoMode && (
        <Sparkles
          count={Math.max(8, Math.round(meta.particleCount * 0.35 * PARTICLE_SCALE))}
          scale={[9.5, 4.2, 8.5]}
          position={[0, 2.0, 0]}
          size={season === 'winter' ? 2.4 : 2.0}
          speed={0.22}
          opacity={0.55}
          color={meta.particleColor}
        />
      )}

      {/* 4-SEASON LANDSCAPE PROPS (Xuân - Hạ - Thu - Đông) */}
      {season === 'spring' && (
        <SpringLandscapeProps showExtraTree={meta.id !== 'tet' && meta.id !== 'march'} />
      )}
      {season === 'summer' && <SummerLandscapeProps isNight={timeOfDay === 'night'} />}
      {season === 'autumn' && <AutumnLandscapeProps showExtraTrees={meta.id !== 'october'} />}
      {season === 'winter' && <WinterLandscapeProps showSnowman={meta.id !== 'christmas'} />}

      {/* 🌸 TẾT NGUYÊN ĐÁN (Tháng 1 & 2) */}
      {meta.id === 'tet' && (
        <group>
          <BlossomTree position={[-2.1, 0, -0.35]} blossomColor="#facc15" />
          <BlossomTree position={[0.85, 0, -0.35]} blossomColor="#f472b6" />
          <GlowingLantern position={[-1.65, 1.85, 0.4]} color="#ef4444" />
          <GlowingLantern position={[0.3, 1.85, 0.4]} color="#ef4444" />
        </group>
      )}

      {/* 💐 MÙNG 8/3 (Tháng 3) */}
      {meta.id === 'march' && (
        <group>
          <BlossomTree position={[-2.0, 0, -0.3]} blossomColor="#f9a8d4" />
          <Float speed={2.4} floatIntensity={0.2} rotationIntensity={0.4}>
            <mesh position={[0.6, 1.8, 0.2]} castShadow>
              <dodecahedronGeometry args={[0.2, 0]} />
              <meshStandardMaterial color="#f43f5e" emissive="#fb7185" emissiveIntensity={0.4} />
            </mesh>
          </Float>
        </group>
      )}

      {/* 🇻🇳 LỄ 30/4 (Tháng 4) */}
      {meta.id === 'april' && <VietnamFlag position={[0.75, 0, -0.25]} />}

      {/* 🎈 MÙA HÈ & QUỐC TẾ THIẾU NHI 1/6 (Tháng 5 & 6) */}
      {meta.id === 'summer' && (
        <group>
          {[
            { pos: [-1.8, 2.1, 0.2] as [number, number, number], color: '#f43f5e' },
            { pos: [-1.4, 2.35, 0.45] as [number, number, number], color: '#38bdf8' },
            { pos: [0.95, 2.15, 0.15] as [number, number, number], color: '#facc15' },
            { pos: [1.3, 2.3, 0.4] as [number, number, number], color: '#a855f7' },
          ].map((b, idx) => (
            <Float key={idx} speed={2 + idx * 0.2} floatIntensity={0.22} rotationIntensity={0}>
              <mesh position={b.pos} castShadow>
                <sphereGeometry args={[0.2, 16, 16]} />
                <meshStandardMaterial color={b.color} roughness={0.25} />
              </mesh>
            </Float>
          ))}
        </group>
      )}

      {/* 🇻🇳 QUỐC KHÁNH 2/9 & 🏮 TẾT TRUNG THU (Tháng 9) */}
      {meta.id === 'september' && (
        <group>
          <VietnamFlag position={[0.75, 0, -0.25]} />
          <Float speed={1.2} floatIntensity={0.25} rotationIntensity={0}>
            <mesh position={[-0.6, 4.2, -4.8]}>
              <sphereGeometry args={[0.95, 28, 28]} />
              <meshStandardMaterial
                color="#fef08a"
                emissive="#facc15"
                emissiveIntensity={0.85}
                roughness={0.3}
              />
            </mesh>
          </Float>
          <GlowingLantern position={[-1.95, 1.8, 0.45]} color="#f59e0b" />
          <GlowingLantern position={[1.45, 1.8, 0.35]} color="#ec4899" />
          <GlowingLantern position={[-0.2, 1.9, 1.1]} color="#ef4444" />
        </group>
      )}

      {/* 🌹 20/10 & 🎃 HALLOWEEN (Tháng 10) */}
      {meta.id === 'october' && (
        <group>
          {[
            [-1.75, 0.2, 0.55],
            [0.65, 0.2, 0.45],
            [2.1, 0.2, 0.3],
          ].map(([x, y, z], idx) => (
            <group key={idx} position={[x, y, z]}>
              <mesh castShadow scale={[1.15, 0.85, 1.15]}>
                <sphereGeometry args={[0.22, 16, 16]} />
                <meshStandardMaterial
                  color="#f97316"
                  emissive="#ea580c"
                  emissiveIntensity={0.35}
                  roughness={0.5}
                />
              </mesh>
              <mesh position={[0, 0.2, 0]}>
                <cylinderGeometry args={[0.03, 0.04, 0.1, 8]} />
                <meshStandardMaterial color="#15803d" />
              </mesh>
            </group>
          ))}
          <Float speed={2.6} floatIntensity={0.25} rotationIntensity={0.15}>
            <group position={[-1.85, 1.85, -0.25]}>
              <mesh castShadow>
                <capsuleGeometry args={[0.2, 0.22, 10, 16]} />
                <meshStandardMaterial color="#ffffff" emissive="#e2e8f0" emissiveIntensity={0.25} />
              </mesh>
              <mesh position={[-0.07, 0.06, 0.18]}>
                <sphereGeometry args={[0.03, 8, 8]} />
                <meshStandardMaterial color="#0f172a" />
              </mesh>
              <mesh position={[0.07, 0.06, 0.18]}>
                <sphereGeometry args={[0.03, 8, 8]} />
                <meshStandardMaterial color="#0f172a" />
              </mesh>
            </group>
          </Float>
        </group>
      )}

      {/* 🎄 GIÁNG SINH / NOEL (Tháng 12) */}
      {meta.id === 'christmas' && (
        <group>
          <group position={[-2.0, 0, -0.25]}>
            <mesh position={[0, 0.25, 0]} castShadow>
              <cylinderGeometry args={[0.1, 0.14, 0.5, 10]} />
              <meshStandardMaterial color="#78350f" />
            </mesh>
            <mesh position={[0, 0.78, 0]} castShadow>
              <coneGeometry args={[0.68, 0.85, 8]} />
              <meshStandardMaterial color="#15803d" roughness={0.7} />
            </mesh>
            <mesh position={[0, 1.28, 0]} castShadow>
              <coneGeometry args={[0.52, 0.72, 8]} />
              <meshStandardMaterial color="#16a34a" roughness={0.7} />
            </mesh>
            <mesh position={[0, 1.72, 0]} castShadow>
              <coneGeometry args={[0.34, 0.55, 8]} />
              <meshStandardMaterial color="#22c55e" roughness={0.7} />
            </mesh>
            <mesh position={[0, 2.08, 0]}>
              <octahedronGeometry args={[0.16, 0]} />
              <meshStandardMaterial color="#facc15" emissive="#fde047" emissiveIntensity={0.8} />
            </mesh>
            {[
              [0.35, 0.72, 0.3],
              [-0.36, 0.82, 0.25],
              [0.24, 1.22, 0.24],
              [-0.22, 1.32, 0.22],
            ].map(([x, y, z], idx) => (
              <mesh key={idx} position={[x, y, z]}>
                <sphereGeometry args={[0.075, 12, 12]} />
                <meshStandardMaterial
                  color={idx % 2 === 0 ? '#ef4444' : '#facc15'}
                  emissive={idx % 2 === 0 ? '#dc2626' : '#f59e0b'}
                  emissiveIntensity={0.45}
                />
              </mesh>
            ))}
          </group>

          <group position={[0.85, 0, 0.35]} rotation={[0, -0.35, 0]}>
            <mesh position={[0, 0.28, 0]} castShadow>
              <sphereGeometry args={[0.3, 18, 18]} />
              <meshStandardMaterial color="#ffffff" roughness={0.7} />
            </mesh>
            <mesh position={[0, 0.68, 0]} castShadow>
              <sphereGeometry args={[0.21, 18, 18]} />
              <meshStandardMaterial color="#ffffff" roughness={0.7} />
            </mesh>
            <mesh position={[0, 0.68, 0.24]} rotation={[Math.PI / 2, 0, 0]}>
              <coneGeometry args={[0.04, 0.16, 10]} />
              <meshStandardMaterial color="#f97316" />
            </mesh>
            <mesh position={[0, 0.96, 0]} castShadow>
              <coneGeometry args={[0.18, 0.3, 14]} />
              <meshStandardMaterial color="#dc2626" />
            </mesh>
            <mesh position={[0, 1.12, 0]}>
              <sphereGeometry args={[0.055, 10, 10]} />
              <meshStandardMaterial color="#ffffff" />
            </mesh>
          </group>
        </group>
      )}
    </group>
  );
}
