import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Html, OrbitControls, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useShallow } from 'zustand/react/shallow';
import {
  FAMILY_MEMBERS,
  ZONES,
  computeAssetValueVND,
  computeCreditCardSettlementSummary,
  computeFamilySavingsBalance,
  formatShortVND,
  getZonesForMember,
  isSavingsCategory,
  resolveTransactionZone,
  type DreamGoal,
  type MemberFilter,
  type MemberId,
  type Transaction,
  type ZoneId,
} from '../../types/finance';
import { useFinanceStore } from '../../store/useFinanceStore';
import {
  CozyHouse,
  CuteCar,
  CuteMotorbike,
  DailyCafeCorner,
  MiniLibrary,
  MiniShop,
  StylizedTree,
  TravelCorner,
} from './IslandModels';
import { ChibiCharacter } from './ChibiCharacter';
import { getSkyColors, SceneLighting, type TimeOfDay } from './SceneLighting';
import type { SeasonPref } from '../../lib/worldMeta';
import { ResponsiveFov } from './ResponsiveFov';
import { getSeasonMeta, SeasonalDecorations } from './SeasonalDecorations';
import { LivingWorldEffects } from './LivingWorldEffects';
import { TransactionBurst3D } from './TransactionBurst3D';
import { CutePet3D } from './CutePet3D';
import { HologramBars3D } from './HologramBars3D';
import { Fireworks3D } from './Fireworks3D';
import { EventCelebration3D, type ActiveCelebration } from './EventCelebration3D';
import { IslandVillageProps } from './IslandVillageProps';
import { IslandAtmosphere3D } from './IslandAtmosphere3D';
import { DreamTree3D } from './DreamTree3D';
import { WiniePiggyBank3D } from './WiniePiggyBank3D';
import { computeMonthlyAwards, pickChibiQuote } from '../../lib/funInsights';
import { IS_MOBILE_DEVICE } from '../../lib/devicePerf';
import { playSparkleSound } from '../../lib/soundEffects';

interface FamilyIsland3DProps {
  activeMember: MemberFilter;
  selectedZone: ZoneId | null;
  transactions: Transaction[];
  cumulativeSavings: number;
  dreamGoal: DreamGoal;
  winieSavings: number;
  winieGoal: DreamGoal;
  monthlyBudget: number;
  selectedMonth: number;
  seasonOverride?: SeasonPref;
  activeCelebration?: ActiveCelebration | null;
  timeOfDay?: TimeOfDay;
  show3DBars?: boolean;
  ecoMode?: boolean;
  onSelectZone: (zone: ZoneId | null) => void;
  onOpenGoal: () => void;
  onOpenWiniePiggy: () => void;
  onOpenEvents?: () => void;
  onEnterForest?: () => void;
}

const CAMERA_PRESETS: Record<
  'overview' | ZoneId,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  overview: { pos: [11.5, 9.8, 12.6], target: [0, 0.2, 0] },
  home: { pos: [0.5, 4.1, 4.4], target: [-0.8, 1.0, -1.2] },
  daily: { pos: [6.4, 3.6, 3.6], target: [3.55, 0.8, 0.85] },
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
  cumulativeSavings,
  dreamGoal,
  winieSavings,
  winieGoal,
  monthlyBudget,
  selectedMonth,
  seasonOverride = 'auto',
  activeCelebration = null,
  timeOfDay = 'day',
  show3DBars = false,
  ecoMode = false,
  onSelectZone,
  onOpenGoal,
  onOpenWiniePiggy,
  onOpenEvents,
  onEnterForest,
}: FamilyIsland3DProps) {
  const [speechState, setSpeechState] = useState<{ memberId: MemberId; text: string } | null>(null);
  const quoteSeedRef = useRef(0);
  const speechTimerRef = useRef<number | null>(null);
  const { memberNames, allTransactions, assetItems, debtItems, goldPrices, monthlyClosings, weather } =
    useFinanceStore(
      useShallow((s) => ({
        memberNames: s.memberNames,
        allTransactions: s.transactions,
        assetItems: s.assetItems,
        debtItems: s.debtItems,
        goldPrices: s.goldPrices,
        monthlyClosings: s.monthlyClosings,
        weather: s.weather,
      }))
    );

  const familyNetWorth = useMemo(() => {
    const netSavings = computeFamilySavingsBalance(allTransactions);
    const assetsTotal =
      netSavings +
      assetItems.reduce((s, a) => s + computeAssetValueVND(a, goldPrices), 0);
    const debtsRemaining = debtItems.reduce(
      (s, d) => s + Math.max(0, d.original_amount - d.paid_amount),
      0
    );
    const { totalUnpaidAllTime } = computeCreditCardSettlementSummary(
      allTransactions,
      monthlyClosings
    );
    return assetsTotal - (debtsRemaining + totalUnpaidAllTime);
  }, [allTransactions, assetItems, debtItems, goldPrices, monthlyClosings]);
  const allowedZones = useMemo(
    () => new Set(getZonesForMember(activeMember)),
    [activeMember]
  );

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
      daily: 0,
      car: 0,
      motorbike: 0,
      shopping: 0,
      education: 0,
      travel: 0,
    };
    for (const tx of filteredTx) {
      const z = resolveTransactionZone(tx);
      if (z === 'income') continue;
      totals[z] += tx.amount;
    }
    return totals;
  }, [filteredTx]);

  const totalSpent = useMemo(
    () =>
      filteredTx
        .filter(
          (t) =>
            t.tx_type !== 'income' &&
            t.zone !== 'income' &&
            !isSavingsCategory(t.category)
        )
        .reduce((s, t) => s + t.amount, 0),
    [filteredTx]
  );

  const totalSavings = useMemo(
    () =>
      Math.max(
        0,
        filteredTx
          .filter((t) => isSavingsCategory(t.category))
          .reduce((s, t) => s + (t.category === 'savings_withdraw' ? -t.amount : t.amount), 0)
      ),
    [filteredTx]
  );

  const lastBurst = useFinanceStore((s) => s.lastBurst);
  const { topSaverId } = useMemo(
    () => computeMonthlyAwards(transactions, memberNames),
    [transactions, memberNames]
  );

  const isOverBudget = totalSpent > monthlyBudget;
  const budgetPct = Math.round((totalSpent / Math.max(1, monthlyBudget)) * 100);
  const weatherCondition = weather?.condition;
  const isWeatherOvercast =
    weatherCondition === 'cloudy' ||
    weatherCondition === 'fog' ||
    weatherCondition === 'drizzle' ||
    weatherCondition === 'rain' ||
    weatherCondition === 'heavy_rain' ||
    weatherCondition === 'thunderstorm';
  const seasonMeta = getSeasonMeta(selectedMonth, seasonOverride);
  const sky = getSkyColors(timeOfDay, isOverBudget, weatherCondition, seasonMeta.season);
  const activeMemberObj =
    activeMember === 'all'
      ? FAMILY_MEMBERS.find((m) => m.id === topSaverId) ?? FAMILY_MEMBERS[2]
      : FAMILY_MEMBERS.find((m) => m.id === activeMember) ?? FAMILY_MEMBERS[0];

  const showBubbleBriefly = (zoneOverride?: ZoneId | null, targetMemberId?: MemberId) => {
    quoteSeedRef.current += 1;
    const speakerId = targetMemberId ?? activeMemberObj.id;
    const text = pickChibiQuote({
      memberId: speakerId,
      budgetPct,
      totalSavings: cumulativeSavings,
      lastZone: zoneOverride,
      seed: quoteSeedRef.current,
    });
    setSpeechState({ memberId: speakerId, text });
    if (speechTimerRef.current) window.clearTimeout(speechTimerRef.current);
    speechTimerRef.current = window.setTimeout(() => setSpeechState(null), 3500);
  };

  // Trigger a cheerful speech bubble right after logging a transaction!
  useEffect(() => {
    if (!lastBurst) return;
    showBubbleBriefly(lastBurst.zone);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastBurst?.id]);

  // Desktop-only gentle periodic speech bubble every 13s (Mobile stays clutter-free: tap-only!)
  useEffect(() => {
    if (IS_MOBILE_DEVICE || ecoMode) return;
    const id = window.setInterval(() => {
      showBubbleBriefly(null);
    }, 13000);
    return () => {
      window.clearInterval(id);
      if (speechTimerRef.current) window.clearTimeout(speechTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeMemberObj.id, budgetPct, ecoMode]);

  return (
    <>
      <color attach="background" args={[sky.bg]} />
      <fog attach="fog" args={[sky.fog, 15, 32]} />

      <SceneLighting
        mood={isOverBudget || isWeatherOvercast ? 'overcast' : seasonMeta.lightingMood}
        timeOfDay={timeOfDay}
        sparkles={false}
        ecoMode={ecoMode}
        sceneKey="island"
      />
      <ResponsiveFov desktopFov={40} mobileFov={55} />

      <group position={[0, -0.35, 0]}>
        {/* Floating Island Grass Top (changes color by season — Spring/Summer/Autumn/Winter!) */}
        <RoundedBox args={[9.6, 0.55, 8.2]} radius={0.25} position={[0, -0.28, 0]} receiveShadow>
          <meshStandardMaterial color={seasonMeta.groundColor} roughness={0.85} />
        </RoundedBox>

        {/* 4-Season (Xuân/Hạ/Thu/Đông) & Vietnamese Festival 3D Decorations */}
        <SeasonalDecorations
          month={selectedMonth}
          seasonOverride={seasonOverride}
          timeOfDay={timeOfDay}
          ecoMode={ecoMode}
        />
        {/* Island Earth Underside */}
        <RoundedBox args={[8.9, 0.72, 7.5]} radius={0.3} position={[0, -0.82, 0]}>
          <meshStandardMaterial color={seasonMeta.earthColor} roughness={0.95} />
        </RoundedBox>

        {/* Stone Driveway & Garden Path */}
        <RoundedBox args={[4.2, 0.06, 2.3]} radius={0.03} position={[1.1, 0.02, 1.95]} receiveShadow>
          <meshStandardMaterial color="#e2e8f0" roughness={0.9} />
        </RoundedBox>
        <RoundedBox args={[0.9, 0.06, 2.0]} radius={0.03} position={[-0.7, 0.02, 0.7]} receiveShadow>
          <meshStandardMaterial color={seasonMeta.pathColor} roughness={0.9} />
        </RoundedBox>

        {/* 1. NGÔI NHÀ */}
        <CozyHouse
          position={[-0.7, 0, -1.35]}
          rotation={[0, 0.12, 0]}
          isSelected={selectedZone === 'home'}
          onSelect={() => allowedZones.has('home') && onSelectZone('home')}
          savingsRatio={cumulativeSavings / Math.max(1, dreamGoal.target)}
          totalSavings={cumulativeSavings}
        />
        {allowedZones.has('home') && (
          <ZoneLabel
            zoneId="home"
            amount={zoneTotals.home}
            position={[-0.7, 2.45, -1.35]}
            isSelected={selectedZone === 'home'}
            onSelect={() => onSelectZone('home')}
          />
        )}

        {/* 2. XE Ô TÔ */}
        <CuteCar
          position={[1.95, 0.04, 1.85]}
          rotation={[0, -0.32, 0]}
          isSelected={selectedZone === 'car'}
          onSelect={() => allowedZones.has('car') && onSelectZone('car')}
        />
        {allowedZones.has('car') && (
          <ZoneLabel
            zoneId="car"
            amount={zoneTotals.car}
            position={[1.95, 1.55, 1.85]}
            isSelected={selectedZone === 'car'}
            onSelect={() => onSelectZone('car')}
          />
        )}

        {/* 3. XE MÁY */}
        <CuteMotorbike
          position={[0.1, 0.04, 2.4]}
          rotation={[0, 0.55, 0]}
          isSelected={selectedZone === 'motorbike'}
          onSelect={() => allowedZones.has('motorbike') && onSelectZone('motorbike')}
        />
        {allowedZones.has('motorbike') && (
          <ZoneLabel
            zoneId="motorbike"
            amount={zoneTotals.motorbike}
            position={[0.1, 1.35, 2.4]}
            isSelected={selectedZone === 'motorbike'}
            onSelect={() => onSelectZone('motorbike')}
          />
        )}

        {/* 4. KHU MUA SẮM */}
        <MiniShop
          position={[2.6, 0, -1.25]}
          rotation={[0, -0.35, 0]}
          isSelected={selectedZone === 'shopping'}
          onSelect={() => allowedZones.has('shopping') && onSelectZone('shopping')}
        />
        {allowedZones.has('shopping') && (
          <ZoneLabel
            zoneId="shopping"
            amount={zoneTotals.shopping}
            position={[2.6, 2.85, -1.25]}
            isSelected={selectedZone === 'shopping'}
            onSelect={() => onSelectZone('shopping')}
          />
        )}

        {/* 5. KHU GIÁO DỤC (Thư viện / Góc Học Tập) */}
        <MiniLibrary
          position={[-3.35, 0, -0.7]}
          rotation={[0, 0.45, 0]}
          isSelected={selectedZone === 'education'}
          onSelect={() => allowedZones.has('education') && onSelectZone('education')}
        />
        {allowedZones.has('education') && (
          <ZoneLabel
            zoneId="education"
            amount={zoneTotals.education}
            position={[-3.35, 2.55, -0.7]}
            isSelected={selectedZone === 'education'}
            onSelect={() => onSelectZone('education')}
          />
        )}

        {/* 6. KHU DU LỊCH (Riêng) */}
        <TravelCorner
          position={[-2.7, 0, 2.15]}
          rotation={[0, 0.3, 0]}
          isSelected={selectedZone === 'travel'}
          onSelect={() => allowedZones.has('travel') && onSelectZone('travel')}
        />
        {allowedZones.has('travel') && (
          <ZoneLabel
            zoneId="travel"
            amount={zoneTotals.travel}
            position={[-2.7, 2.45, 2.15]}
            isSelected={selectedZone === 'travel'}
            onSelect={() => onSelectZone('travel')}
          />
        )}

        {/* 7. KHU HẰNG NGÀY & GIẢI TRÍ */}
        <DailyCafeCorner
          position={[3.55, 0, 0.85]}
          rotation={[0, -0.45, 0]}
          isSelected={selectedZone === 'daily'}
          onSelect={() => allowedZones.has('daily') && onSelectZone('daily')}
        />
        {allowedZones.has('daily') && (
          <ZoneLabel
            zoneId="daily"
            amount={zoneTotals.daily}
            position={[3.55, 2.2, 0.85]}
            isSelected={selectedZone === 'daily'}
            onSelect={() => onSelectZone('daily')}
          />
        )}

        {/* 4. Living Family Chibis: Ba, Mẹ & Winie together when viewing All / Chi chung! */}
        {activeMember === 'all' || activeMember === 'family' ? (
          <>
            {(
              [
                { member: FAMILY_MEMBERS[0], pos: [0.68, 0.04, 0.88] as [number, number, number], rot: [0, -0.3, 0] as [number, number, number] },
                { member: FAMILY_MEMBERS[1], pos: [1.55, 0.04, -0.15] as [number, number, number], rot: [0, -0.55, 0] as [number, number, number] },
                { member: FAMILY_MEMBERS[2], pos: [-1.1, 0.04, 0.95] as [number, number, number], rot: [0, 0.45, 0] as [number, number, number] },
              ]
            ).map(({ member, pos, rot }) => (
              <ChibiCharacter
                key={member.id}
                member={member}
                isSelected={speechState?.memberId === member.id}
                hasCrown={topSaverId === member.id}
                speechText={speechState?.memberId === member.id ? speechState.text : null}
                position={pos}
                rotation={rot}
                scale={0.6}
                onClick={() => {
                  playSparkleSound();
                  showBubbleBriefly(null, member.id);
                }}
              />
            ))}
          </>
        ) : (
          <ChibiCharacter
            member={activeMemberObj}
            isSelected={true}
            hasCrown={topSaverId === activeMemberObj.id}
            speechText={speechState?.memberId === activeMemberObj.id ? speechState.text : null}
            position={[-1.1, 0.04, 0.95]}
            rotation={[0, 0.45, 0]}
            scale={0.62}
            onClick={() => {
              playSparkleSound();
              showBubbleBriefly(null, activeMemberObj.id);
            }}
          />
        )}

        {/* Decorative Trees + Interactive Fairytale Forest Portal (ONLY when Winie is selected!) */}
        {activeMember === 'winie' && onEnterForest ? (
          <group
            position={[-3.9, 0, -2.9]}
            onClick={(e) => {
              e.stopPropagation();
              playSparkleSound();
              onEnterForest();
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              document.body.style.cursor = 'pointer';
            }}
            onPointerOut={() => {
              document.body.style.cursor = 'auto';
            }}
          >
            <StylizedTree position={[0, 0, 0]} scale={1.15} />
            <StylizedTree position={[0.75, 0, -0.35]} scale={0.75} />
            <mesh position={[0.35, 0.2, 0.45]}>
              <sphereGeometry args={[0.18, 10, 10]} />
              <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={0.25} />
            </mesh>
            <Html position={[0.25, 2.25, 0]} center zIndexRange={[15, 0]}>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  playSparkleSound();
                  onEnterForest();
                }}
                className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[11px] font-extrabold shadow-lg border border-emerald-400 whitespace-nowrap cursor-pointer will-change-transform hover:scale-105 transition-transform"
              >
                🌲 Rừng Winie
              </button>
            </Html>
          </group>
        ) : (
          <StylizedTree position={[-3.9, 0, -2.9]} scale={1.15} />
        )}
        <DreamTree3D
          position={[1.0, 0, -3.0]}
          totalSavings={cumulativeSavings}
          dreamGoal={dreamGoal}
          onOpenGoal={onOpenGoal}
        />
        <WiniePiggyBank3D
          position={[-0.45, 0, -3.1]}
          rotationY={0.55}
          balance={winieSavings}
          goal={winieGoal}
          alwaysShowLabel={activeMember === 'winie'}
          onOpen={onOpenWiniePiggy}
        />
        <StylizedTree position={[3.9, 0, 2.8]} scale={0.85} />

        {/* Sea Ring, Waterfall, Rubber Duckie, Paper Boat, Butterflies/Fireflies & Net Worth Evolution */}
        <IslandAtmosphere3D
          timeOfDay={timeOfDay}
          netWorth={familyNetWorth}
          ecoMode={ecoMode}
        />

        {/* Kenney Fences, Streetlamps, Windmill, Savings Balloon & Real-Time Weather / Budget Rain */}
        <IslandVillageProps
          timeOfDay={timeOfDay}
          budgetRatio={totalSpent / (monthlyBudget || 1)}
          savingsRatio={totalSavings / 10_000_000}
          weatherCondition={weatherCondition}
        />

        {/* Living World: Orbiting Airplane, Drifting Clouds, Floating Rocks & Night Stars */}
        <LivingWorldEffects
          timeOfDay={timeOfDay}
          isOverBudget={isOverBudget}
          weatherCondition={weatherCondition}
          ecoMode={ecoMode}
        />

        {/* Interactive Family Corgi Puppy trotting around the courtyard */}
        <CutePet3D />

        {/* Toggleable 3D Hologram Energy Bars */}
        <HologramBars3D visible={show3DBars} zoneTotals={zoneTotals} />

        {/* 🎂💍💕 Special Family Celebration 3D (Birthday, Wedding, Dating Anniversary) */}
        <EventCelebration3D
          celebration={activeCelebration}
          ecoMode={ecoMode}
          onClickBanner={onOpenEvents}
        />

        {/* 3D Fireworks during Night mode on Tết (T1/T2), 30/4 (T4), 2/9 (T9), Savings OR Special Events! */}
        <Fireworks3D
          active={
            Boolean(activeCelebration) ||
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
    </>
  );
}
