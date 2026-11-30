import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Html, OrbitControls, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import {
  FAMILY_MEMBERS,
  ZONES,
  formatShortVND,
  type MemberFilter,
  type Transaction,
  type ZoneId,
} from '../../types/finance';
import { useFinanceStore } from '../../store/useFinanceStore';
import {
  CozyHouse,
  CuteCar,
  CuteMotorbike,
  MiniLibrary,
  MiniShop,
  StylizedTree,
  TravelCorner,
} from './IslandModels';
import { ChibiCharacter } from './ChibiCharacter';
import { getSkyColors, SceneLighting, type TimeOfDay } from './SceneLighting';
import { ResponsiveFov } from './ResponsiveFov';
import { getSeasonMeta, SeasonalDecorations } from './SeasonalDecorations';
import { LivingWorldEffects } from './LivingWorldEffects';
import { TransactionBurst3D } from './TransactionBurst3D';
import { CutePet3D } from './CutePet3D';
import { HologramBars3D } from './HologramBars3D';
import { Fireworks3D } from './Fireworks3D';
import { IslandVillageProps } from './IslandVillageProps';
import { CanvasPerf } from './CanvasPerf';
import { OPTIMAL_DPR, OPTIMAL_GL_CONFIG } from '../../lib/devicePerf';

interface FamilyIsland3DProps {
  activeMember: MemberFilter;
  selectedZone: ZoneId | null;
  transactions: Transaction[];
  monthlyBudget: number;
  selectedMonth: number;
  timeOfDay?: TimeOfDay;
  show3DBars?: boolean;
  paused?: boolean;
  onSelectZone: (zone: ZoneId | null) => void;
}

const CAMERA_PRESETS: Record<
  'overview' | ZoneId,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  overview: { pos: [11.5, 9.8, 12.6], target: [0, 0.2, 0] },
  home: { pos: [0.5, 4.1, 4.4], target: [-0.8, 1.0, -1.2] },
  car: { pos: [4.8, 3.0, 4.6], target: [1.5, 0.4, 1.7] },
  motorbike: { pos: [2.2, 2.7, 5.2], target: [-0.2, 0.4, 2.3] },
  shopping: { pos: [5.4, 3.5, 2.2], target: [2.4, 0.9, -1.2] },
  education: { pos: [-5.2, 3.6, 2.2], target: [-3.1, 0.9, -0.4] },
  travel: { pos: [-4.4, 3.3, 5.4], target: [-2.6, 0.7, 2.2] },
};

function CameraRig({ selectedZone }: { selectedZone: ZoneId | null }) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const desiredPos = useRef(new THREE.Vector3(...CAMERA_PRESETS.overview.pos));
  const desiredTarget = useRef(new THREE.Vector3(...CAMERA_PRESETS.overview.target));
  const introDone = useRef(false);

  useEffect(() => {
    // Cinematic fly-in start position high above the island
    camera.position.set(16.5, 15.5, 17.5);
    introDone.current = false;
  }, [camera]);

  useFrame(() => {
    // Skip redundant camera/OrbitControls math once cinematic intro is done and user is freely orbiting
    if (introDone.current && !selectedZone) {
      if (
        controlsRef.current &&
        controlsRef.current.target.distanceToSquared(desiredTarget.current) > 0.0004
      ) {
        controlsRef.current.target.lerp(desiredTarget.current, 0.1);
        controlsRef.current.update();
      }
      return;
    }

    const preset = selectedZone ? CAMERA_PRESETS[selectedZone] : CAMERA_PRESETS.overview;
    desiredPos.current.set(...preset.pos);
    desiredTarget.current.set(...preset.target);

    if (selectedZone) {
      introDone.current = true;
      camera.position.lerp(desiredPos.current, 0.08);
    } else if (!introDone.current) {
      camera.position.lerp(desiredPos.current, 0.065);
      if (camera.position.distanceToSquared(desiredPos.current) < 0.0225) {
        introDone.current = true;
      }
    }

    if (controlsRef.current) {
      controlsRef.current.target.lerp(desiredTarget.current, 0.08);
      controlsRef.current.update();
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enablePan={false}
      minDistance={4.5}
      maxDistance={22}
      minPolarAngle={Math.PI / 5}
      maxPolarAngle={Math.PI / 2.25}
      onStart={() => {
        introDone.current = true;
      }}
    />
  );
}

function ZoneLabel({
  zoneId,
  amount,
  position,
  isSelected,
  onSelect,
}: {
  zoneId: ZoneId;
  amount: number;
  position: [number, number, number];
  isSelected: boolean;
  onSelect: () => void;
}) {
  const meta = ZONES[zoneId];
  return (
    <Html position={position} center zIndexRange={[10, 0]}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
        className={`group flex items-center gap-1 px-2.5 py-1 rounded-full shadow-md border will-change-transform transition-transform whitespace-nowrap cursor-pointer ${
          isSelected
            ? 'bg-slate-900 text-white border-slate-700 scale-110'
            : 'bg-white/95 text-slate-800 border-slate-200/80 hover:scale-105'
        }`}
      >
        <span className="text-xs">{meta.emoji}</span>
        <span className="text-[11px] font-bold">{meta.label}</span>
        <span
          className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
            isSelected ? 'bg-amber-400 text-slate-900' : 'bg-slate-100 text-slate-700'
          }`}
        >
          {formatShortVND(amount)}
        </span>
      </button>
    </Html>
  );
}

export function FamilyIsland3D({
  activeMember,
  selectedZone,
  transactions,
  monthlyBudget,
  selectedMonth,
  timeOfDay = 'day',
  show3DBars = false,
  paused = false,
  onSelectZone,
}: FamilyIsland3DProps) {
  const filteredTx = useMemo(
    () =>
      activeMember === 'all'
        ? transactions
        : transactions.filter((t) => t.member_id === activeMember),
    [transactions, activeMember]
  );

  const zoneTotals = useMemo(() => {
    const totals: Record<ZoneId, number> = {
      home: 0,
      car: 0,
      motorbike: 0,
      shopping: 0,
      education: 0,
      travel: 0,
    };
    for (const tx of filteredTx) {
      if (tx.tx_type === 'income' || tx.zone === 'income') continue;
      totals[tx.zone] += tx.amount;
    }
    return totals;
  }, [filteredTx]);

  const totalSpent = useMemo(
    () =>
      filteredTx
        .filter((t) => t.tx_type !== 'income' && t.zone !== 'income' && t.category !== 'savings')
        .reduce((s, t) => s + t.amount, 0),
    [filteredTx]
  );

  const totalSavings = useMemo(
    () => filteredTx.filter((t) => t.category === 'savings').reduce((s, t) => s + t.amount, 0),
    [filteredTx]
  );

  const lastBurst = useFinanceStore((s) => s.lastBurst);
  const isOverBudget = totalSpent > monthlyBudget;
  const sky = getSkyColors(timeOfDay, isOverBudget);
  const seasonMeta = getSeasonMeta(selectedMonth);
  const activeMemberObj =
    activeMember === 'all' ? null : FAMILY_MEMBERS.find((m) => m.id === activeMember) ?? null;

  return (
    <Canvas
      shadows
      frameloop={paused ? 'never' : 'always'}
      dpr={OPTIMAL_DPR}
      gl={OPTIMAL_GL_CONFIG}
      camera={{ position: CAMERA_PRESETS.overview.pos, fov: 40 }}
      className="w-full h-full touch-none"
      onPointerMissed={() => {
        if (selectedZone) onSelectZone(null);
      }}
    >
      <CanvasPerf />
      <color attach="background" args={[sky.bg]} />
      <fog attach="fog" args={[sky.fog, 15, 32]} />

      <SceneLighting
        mood={isOverBudget ? 'overcast' : 'sunny'}
        timeOfDay={timeOfDay}
        sparkles={false}
      />
      <ResponsiveFov desktopFov={40} mobileFov={55} />

      <group position={[0, -0.35, 0]}>
        {/* Floating Island Grass Top (changes color by season — snowy white in December!) */}
        <RoundedBox args={[9.6, 0.55, 8.2]} radius={0.25} position={[0, -0.28, 0]} receiveShadow>
          <meshStandardMaterial color={seasonMeta.groundColor} roughness={0.85} />
        </RoundedBox>

        {/* Seasonal & Vietnamese Festival 3D Decorations */}
        <SeasonalDecorations month={selectedMonth} />
        {/* Island Earth Underside */}
        <RoundedBox args={[8.9, 0.72, 7.5]} radius={0.3} position={[0, -0.82, 0]}>
          <meshStandardMaterial color="#c2410c" roughness={0.95} />
        </RoundedBox>

        {/* Stone Driveway & Garden Path */}
        <RoundedBox args={[4.2, 0.06, 2.3]} radius={0.03} position={[1.1, 0.02, 1.95]} receiveShadow>
          <meshStandardMaterial color="#e2e8f0" roughness={0.9} />
        </RoundedBox>
        <RoundedBox args={[0.9, 0.06, 2.0]} radius={0.03} position={[-0.7, 0.02, 0.7]} receiveShadow>
          <meshStandardMaterial color="#fef3c7" roughness={0.9} />
        </RoundedBox>

        {/* 1. NGÔI NHÀ */}
        <CozyHouse
          position={[-0.7, 0, -1.35]}
          rotation={[0, 0.12, 0]}
          isSelected={selectedZone === 'home'}
          onSelect={() => onSelectZone('home')}
          savingsRatio={totalSavings / 10_000_000}
        />
        <ZoneLabel
          zoneId="home"
          amount={zoneTotals.home}
          position={[-0.7, 2.45, -1.35]}
          isSelected={selectedZone === 'home'}
          onSelect={() => onSelectZone('home')}
        />

        {/* 2. XE Ô TÔ */}
        <CuteCar
          position={[1.95, 0.04, 1.85]}
          rotation={[0, -0.32, 0]}
          isSelected={selectedZone === 'car'}
          onSelect={() => onSelectZone('car')}
        />
        <ZoneLabel
          zoneId="car"
          amount={zoneTotals.car}
          position={[1.95, 1.55, 1.85]}
          isSelected={selectedZone === 'car'}
          onSelect={() => onSelectZone('car')}
        />

        {/* 3. XE MÁY */}
        <CuteMotorbike
          position={[0.1, 0.04, 2.4]}
          rotation={[0, 0.55, 0]}
          isSelected={selectedZone === 'motorbike'}
          onSelect={() => onSelectZone('motorbike')}
        />
        <ZoneLabel
          zoneId="motorbike"
          amount={zoneTotals.motorbike}
          position={[0.1, 1.35, 2.4]}
          isSelected={selectedZone === 'motorbike'}
          onSelect={() => onSelectZone('motorbike')}
        />

        {/* 4. KHU MUA SẮM */}
        <MiniShop
          position={[2.6, 0, -1.25]}
          rotation={[0, -0.35, 0]}
          isSelected={selectedZone === 'shopping'}
          onSelect={() => onSelectZone('shopping')}
        />
        <ZoneLabel
          zoneId="shopping"
          amount={zoneTotals.shopping}
          position={[2.6, 2.85, -1.25]}
          isSelected={selectedZone === 'shopping'}
          onSelect={() => onSelectZone('shopping')}
        />

        {/* 5. KHU GIÁO DỤC (Thư viện / Góc Học Tập) */}
        <MiniLibrary
          position={[-3.35, 0, -0.7]}
          rotation={[0, 0.45, 0]}
          isSelected={selectedZone === 'education'}
          onSelect={() => onSelectZone('education')}
        />
        <ZoneLabel
          zoneId="education"
          amount={zoneTotals.education}
          position={[-3.35, 2.55, -0.7]}
          isSelected={selectedZone === 'education'}
          onSelect={() => onSelectZone('education')}
        />

        {/* 6. KHU DU LỊCH & ĂN CHƠI */}
        <TravelCorner
          position={[-2.7, 0, 2.15]}
          rotation={[0, 0.3, 0]}
          isSelected={selectedZone === 'travel'}
          onSelect={() => onSelectZone('travel')}
        />
        <ZoneLabel
          zoneId="travel"
          amount={zoneTotals.travel}
          position={[-2.7, 2.45, 2.15]}
          isSelected={selectedZone === 'travel'}
          onSelect={() => onSelectZone('travel')}
        />

        {/* Active Spender mini avatar standing on the garden path */}
        {activeMemberObj && (
          <ChibiCharacter
            member={activeMemberObj}
            isSelected={true}
            position={[-1.1, 0.04, 0.95]}
            rotation={[0, 0.45, 0]}
            scale={0.62}
          />
        )}

        {/* Decorative Stylized Trees (back-right tree replaced by Kenney Windmill!) */}
        <StylizedTree position={[-3.9, 0, -2.9]} scale={1.15} />
        <StylizedTree position={[1.0, 0, -3.0]} scale={0.95} />
        <StylizedTree position={[3.9, 0, 2.8]} scale={0.85} />

        {/* Kenney Fences, Streetlamps, Windmill, Savings Balloon & Budget Rainbow/Rain */}
        <IslandVillageProps
          timeOfDay={timeOfDay}
          budgetRatio={totalSpent / (monthlyBudget || 1)}
          savingsRatio={totalSavings / 10_000_000}
        />

        {/* Living World: Orbiting Airplane, Drifting Clouds, Floating Rocks & Night Stars */}
        <LivingWorldEffects timeOfDay={timeOfDay} isOverBudget={isOverBudget} />

        {/* Interactive Family Corgi Puppy trotting around the courtyard */}
        <CutePet3D />

        {/* Toggleable 3D Hologram Energy Bars */}
        <HologramBars3D visible={show3DBars} zoneTotals={zoneTotals} />

        {/* 3D Fireworks during Night mode on Tết (T1/T2), 30/4 (T4), 2/9 (T9) OR when saving! */}
        <Fireworks3D
          active={
            (timeOfDay === 'night' &&
              (selectedMonth === 0 ||
                selectedMonth === 1 ||
                selectedMonth === 3 ||
                selectedMonth === 8)) ||
            Boolean(lastBurst?.isSavings)
          }
        />

        {/* 3D Coin Shower & Energy Burst when recording a transaction */}
        <TransactionBurst3D burst={lastBurst} />

        <ContactShadows frames={1} position={[0, 0.01, 0]} opacity={0.32} scale={12} blur={2.1} far={5} />
      </group>

      <CameraRig selectedZone={selectedZone} />
    </Canvas>
  );
}
