import { Float, RoundedBox, Sparkles } from '@react-three/drei';
import { PARTICLE_SCALE } from '../../lib/devicePerf';

export interface SeasonMeta {
  id: string;
  badge: string;
  groundColor: string;
  particleColor: string;
  particleCount: number;
}

export function getSeasonMeta(monthIndex: number): SeasonMeta {
  switch (monthIndex) {
    case 0: // Tháng 1
    case 1: // Tháng 2
      return {
        id: 'tet',
        badge: '🌸 Tết Nguyên Đán',
        groundColor: '#86efac',
        particleColor: '#fda4af',
        particleCount: 45,
      };
    case 2: // Tháng 3
      return {
        id: 'march',
        badge: '💐 Mùng 8/3',
        groundColor: '#86efac',
        particleColor: '#f9a8d4',
        particleCount: 35,
      };
    case 3: // Tháng 4
      return {
        id: 'april',
        badge: '🇻🇳 Lễ 30/4',
        groundColor: '#86efac',
        particleColor: '#fde047',
        particleCount: 30,
      };
    case 4: // Tháng 5
    case 5: // Tháng 6
      return {
        id: 'summer',
        badge: monthIndex === 5 ? '🎈 Quốc tế Thiếu nhi 1/6' : '☀️ Mùa Hè',
        groundColor: '#4ade80',
        particleColor: '#fef08a',
        particleCount: 28,
      };
    case 8: // Tháng 9
      return {
        id: 'september',
        badge: '🇻🇳 2/9 & 🏮 Trung Thu',
        groundColor: '#86efac',
        particleColor: '#fde047',
        particleCount: 48,
      };
    case 9: // Tháng 10
      return {
        id: 'october',
        badge: '🌹 20/10 & 🎃 Halloween',
        groundColor: '#a3e635',
        particleColor: '#fb923c',
        particleCount: 36,
      };
    case 10: // Tháng 11
      return {
        id: 'november',
        badge: '🍂 Mùa Thu & 20/11',
        groundColor: '#bef264',
        particleColor: '#f59e0b',
        particleCount: 45,
      };
    case 11: // Tháng 12
      return {
        id: 'christmas',
        badge: '🎄 Giáng Sinh',
        groundColor: '#f1f5f9', // Snow-covered island!
        particleColor: '#ffffff',
        particleCount: 80,
      };
    default: // Tháng 7, 8
      return {
        id: 'normal',
        badge: '🌿 Đảo Gia Đình',
        groundColor: '#86efac',
        particleColor: '#fef08a',
        particleCount: 24,
      };
  }
}

/** 3D Vietnamese National Flag (Cờ đỏ sao vàng) */
function VietnamFlag({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {/* Flagpole */}
      <mesh position={[0, 1.05, 0]} castShadow>
        <cylinderGeometry args={[0.03, 0.04, 2.1, 10]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.6} roughness={0.3} />
      </mesh>
      <mesh position={[0, 2.14, 0]}>
        <sphereGeometry args={[0.06, 12, 12]} />
        <meshStandardMaterial color="#facc15" metalness={0.6} roughness={0.25} />
      </mesh>
      {/* Red Flag Banner */}
      <Float speed={3} floatIntensity={0.04} rotationIntensity={0.08}>
        <group position={[0.42, 1.82, 0]}>
          <RoundedBox args={[0.8, 0.52, 0.04]} radius={0.015} castShadow>
            <meshStandardMaterial color="#dc2626" roughness={0.5} />
          </RoundedBox>
          {/* Golden Star center emblem */}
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

/** Blossoming Mai (yellow) or Đào (pink) Tree for Tết */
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
      {/* Terracotta Pot */}
      <mesh position={[0, 0.14, 0]} castShadow>
        <cylinderGeometry args={[0.24, 0.18, 0.28, 16]} />
        <meshStandardMaterial color="#dc2626" roughness={0.55} />
      </mesh>
      {/* Blossoms */}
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

export function SeasonalDecorations({ month }: { month: number }) {
  const meta = getSeasonMeta(month);

  return (
    <group>
      {/* Seasonal Falling / Floating Particles (Snow, Petals, Leaves, Fireflies) */}
      <Sparkles
        count={Math.max(12, Math.round(meta.particleCount * PARTICLE_SCALE))}
        scale={[10, 4.8, 9]}
        position={[0, 2.2, 0]}
        size={meta.id === 'christmas' ? 3.4 : 2.6}
        speed={meta.id === 'christmas' ? 0.55 : 0.3}
        opacity={0.75}
        color={meta.particleColor}
      />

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
          {/* Giant Glowing Full Moon behind the island */}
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
          {/* Glowing Pumpkins along the garden path */}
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
          {/* Cute Friendly Little Ghost floating above */}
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

      {/* 🍂 MÙA THU & 20/11 (Tháng 11) */}
      {meta.id === 'november' && (
        <group>
          <BlossomTree position={[-2.05, 0, -0.3]} blossomColor="#f59e0b" />
          <BlossomTree position={[0.9, 0, -0.3]} blossomColor="#ea580c" />
        </group>
      )}

      {/* 🎄 GIÁNG SINH / NOEL (Tháng 12) */}
      {meta.id === 'christmas' && (
        <group>
          {/* Decorated Christmas Tree */}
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
            {/* Glowing Golden Star Topper */}
            <mesh position={[0, 2.08, 0]}>
              <octahedronGeometry args={[0.16, 0]} />
              <meshStandardMaterial color="#facc15" emissive="#fde047" emissiveIntensity={0.8} />
            </mesh>
            {/* Red & Gold Ornaments */}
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

          {/* Cute Snowman with Red Hat */}
          <group position={[0.85, 0, 0.35]} rotation={[0, -0.35, 0]}>
            <mesh position={[0, 0.28, 0]} castShadow>
              <sphereGeometry args={[0.3, 18, 18]} />
              <meshStandardMaterial color="#ffffff" roughness={0.7} />
            </mesh>
            <mesh position={[0, 0.68, 0]} castShadow>
              <sphereGeometry args={[0.21, 18, 18]} />
              <meshStandardMaterial color="#ffffff" roughness={0.7} />
            </mesh>
            {/* Carrot Nose */}
            <mesh position={[0, 0.68, 0.24]} rotation={[Math.PI / 2, 0, 0]}>
              <coneGeometry args={[0.04, 0.16, 10]} />
              <meshStandardMaterial color="#f97316" />
            </mesh>
            {/* Red Santa Hat */}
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
