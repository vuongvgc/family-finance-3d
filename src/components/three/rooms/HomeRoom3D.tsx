import { Suspense, useLayoutEffect, useMemo, useRef } from 'react';
import { ContactShadows, Float, Html, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { useShallow } from 'zustand/react/shallow';
import {
  FAMILY_MEMBERS,
  computeAssetValueVND,
  computeCreditCardSettlementSummary,
  computeFamilySavingsBalance,
  formatShortVND,
  isCategoryForMember,
  resolveTransactionZone,
  type MemberFilter,
  type Transaction,
} from '../../../types/finance';
import { isIncomeTransaction, useFinanceStore } from '../../../store/useFinanceStore';
import { ChibiCharacter } from '../ChibiCharacter';
import { GlbModel } from '../GlbModel';
import { SceneLighting } from '../SceneLighting';
import { ResponsiveFov } from '../ResponsiveFov';
import { RoomCameraRig, RoomStation } from './RoomStation';
import { GoldSparkles3D, SteamWisps3D } from './RoomMicroEffects3D';

const HOME_CAMERA_POS: [number, number, number] = [8.8, 7.8, 9.0];
const STACK_COIN_GEO = new THREE.CylinderGeometry(0.12, 0.12, 0.055, 14);
const STACK_COIN_MAT = new THREE.MeshStandardMaterial({
  color: '#facc15',
  metalness: 0.75,
  roughness: 0.2,
});
const COIN_DUMMY = new THREE.Object3D();

function CoinStackInstanced({ count }: { count: number }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    for (let idx = 0; idx < count; idx++) {
      COIN_DUMMY.position.set((idx % 2) * 0.26 - 0.13, Math.floor(idx / 2) * 0.075, 0);
      COIN_DUMMY.updateMatrix();
      mesh.setMatrixAt(idx, COIN_DUMMY.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [count]);

  return (
    <instancedMesh
      ref={meshRef}
      args={[STACK_COIN_GEO, STACK_COIN_MAT, count]}
      position={[0.25, 0.05, 0.52]}
      castShadow
    />
  );
}

interface HomeRoom3DProps {
  activeMember: MemberFilter;
  selectedCategory: string | null;
  transactions: Transaction[];
  ecoMode?: boolean;
  onSelectCategory: (cat: string | null) => void;
}

export function HomeRoom3D({
  activeMember,
  selectedCategory,
  transactions,
  ecoMode = false,
  onSelectCategory,
}: HomeRoom3DProps) {
  const { allTransactions, assetItems, debtItems, goldPrices, monthlyClosings } = useFinanceStore(
    useShallow((s) => ({
      allTransactions: s.transactions,
      assetItems: s.assetItems,
      debtItems: s.debtItems,
      goldPrices: s.goldPrices,
      monthlyClosings: s.monthlyClosings,
    }))
  );

  const homeTx = useMemo(
    () =>
      transactions.filter(
        (t) =>
          resolveTransactionZone(t) === 'home' &&
          (activeMember === 'all' || t.member_id === activeMember)
      ),
    [transactions, activeMember]
  );

  const totals = useMemo(() => {
    const map = { food: 0, utilities: 0, savings: 0, debt: 0, gifts: 0 };
    for (const t of homeTx) {
      if (t.category === 'food') map.food += t.amount;
      if (t.category === 'utilities') map.utilities += t.amount;
      if (t.category === 'savings') map.savings += t.amount;
      if (t.category === 'savings_withdraw') map.savings -= t.amount;
      if (t.category === 'debt') map.debt += t.amount;
      if (t.category === 'shop_gifts') map.gifts += t.amount;
    }
    return map;
  }, [homeTx]);

  // Live all-time wealth & debt metrics (NOT reset by month!) + unpaid credit card statements
  const balance3D = useMemo(() => {
    const allTimeNetSavings = computeFamilySavingsBalance(allTransactions);
    const landAssets = assetItems
      .filter((a) => a.type === 'land')
      .reduce((s, a) => s + computeAssetValueVND(a, goldPrices), 0);
    const goldAssets = assetItems
      .filter((a) => a.type === 'gold')
      .reduce((s, a) => s + computeAssetValueVND(a, goldPrices), 0);
    const cashAssets =
      allTimeNetSavings +
      assetItems
        .filter((a) => a.type !== 'land' && a.type !== 'gold')
        .reduce((s, a) => s + computeAssetValueVND(a, goldPrices), 0);
    const totalAssets = landAssets + goldAssets + cashAssets;

    const ccSummary = computeCreditCardSettlementSummary(allTransactions, monthlyClosings);
    const monthlyCreditCard =
      activeMember === 'all'
        ? ccSummary.totalUnpaidAllTime
        : transactions
            .filter(
              (t) =>
                !isIncomeTransaction(t) &&
                t.payment_method === 'credit_card' &&
                t.member_id === activeMember
            )
            .reduce((s, t) => s + t.amount, 0);

    const activeDebts = debtItems.filter((d) => d.original_amount > d.paid_amount);
    const debtOriginal = debtItems.reduce((s, d) => s + d.original_amount, 0);
    const debtPaid = debtItems.reduce((s, d) => s + d.paid_amount, 0);
    const debtRemaining = debtItems.reduce(
      (s, d) => s + Math.max(0, d.original_amount - d.paid_amount),
      0
    );
    const debtPaidRatio = debtOriginal > 0 ? Math.min(1, debtPaid / debtOriginal) : 0;

    return {
      landAssets,
      goldAssets,
      cashAssets,
      totalAssets,
      monthlyCreditCard,
      activeDebts,
      debtOriginal,
      debtRemaining,
      debtPaidRatio,
      allDebtsCleared: debtItems.length > 0 && debtRemaining === 0,
    };
  }, [allTransactions, assetItems, debtItems, goldPrices, monthlyClosings, transactions, activeMember]);

  const coinCount = Math.min(16, Math.max(2, Math.floor(balance3D.cashAssets / 2_000_000) + 2));
  const goldBarCount =
    balance3D.goldAssets <= 0
      ? 1
      : Math.min(6, Math.max(2, Math.floor(balance3D.goldAssets / 10_000_000) + 2));
  const landDeedCount =
    balance3D.landAssets <= 0
      ? 1
      : Math.min(3, Math.max(1, Math.floor(balance3D.landAssets / 100_000_000) + 1));
  const piggyScale = Math.min(1.22, 0.92 + (balance3D.cashAssets / 50_000_000) * 0.3);

  const displayedDebtAmount =
    balance3D.debtRemaining + balance3D.monthlyCreditCard > 0
      ? balance3D.debtRemaining + balance3D.monthlyCreditCard
      : totals.debt;

  const activeMemberObj =
    activeMember === 'all' || activeMember === 'family'
      ? FAMILY_MEMBERS[1]
      : FAMILY_MEMBERS.find((m) => m.id === activeMember) ?? FAMILY_MEMBERS[0];

  return (
    <>
      <color attach="background" args={['#ffedd5']} />
      <fog attach="fog" args={['#ffedd5', 13, 25]} />

      <SceneLighting mood="warm" sparkles={true} ecoMode={ecoMode} sceneKey="home" />
      <ResponsiveFov desktopFov={42} mobileFov={54} />

      <group position={[0, -0.8, 0]}>
        {/* Wooden Room Floor */}
        <RoundedBox args={[6.6, 0.3, 6.6]} radius={0.12} position={[0, -0.15, 0]} receiveShadow>
          <meshStandardMaterial color="#f5d0a9" roughness={0.75} />
        </RoundedBox>

        {/* Back & Left Walls */}
        <RoundedBox args={[6.6, 3.1, 0.24]} radius={0.08} position={[0, 1.5, -3.2]} receiveShadow>
          <meshStandardMaterial color="#fff7ed" roughness={0.8} />
        </RoundedBox>
        <RoundedBox args={[0.24, 3.1, 6.6]} radius={0.08} position={[-3.2, 1.5, 0]} receiveShadow>
          <meshStandardMaterial color="#ffedd5" roughness={0.8} />
        </RoundedBox>

        {/* Sunlit Window */}
        <group position={[0, 1.85, -3.05]}>
          <RoundedBox args={[1.6, 1.15, 0.08]} radius={0.05}>
            <meshStandardMaterial color="#fb923c" roughness={0.5} />
          </RoundedBox>
          <mesh position={[0, 0, 0.03]}>
            <boxGeometry args={[1.4, 0.95, 0.04]} />
            <meshStandardMaterial color="#bae6fd" emissive="#7dd3fc" emissiveIntensity={0.45} />
          </mesh>
        </group>

        {/* Cozy Kenney Rug & Potted Plant */}
        <Suspense fallback={null}>
          <GlbModel url="/models/furniture/rug.glb" position={[0, 0.01, 0.35]} targetSize={2.4} />
          <GlbModel url="/models/furniture/potted-plant.glb" position={[-2.6, 0, 2.5]} targetSize={0.95} />
        </Suspense>

        {/* STATION 1: 🍽️ BÀN ĂN & TỦ LẠNH (Đi chợ & Cơm nhà + Nồi lẩu & Giỏ trái cây 3D) */}
        {isCategoryForMember('food', activeMember) && (
          <RoomStation
            position={[-1.65, 0, -1.35]}
            labelPosition={[0, 2.05, 0]}
            emoji="🍽️"
            label="Đi chợ & Cơm nhà"
            amount={totals.food}
            accentColor="#f97316"
            isSelected={selectedCategory === 'food'}
            onSelect={() => onSelectCategory('food')}
          >
            <Suspense fallback={null}>
              <GlbModel url="/models/furniture/fridge.glb" position={[-0.78, 0, -0.78]} targetSize={1.7} />
              <GlbModel url="/models/furniture/dining-table.glb" position={[0.25, 0, 0.12]} targetSize={1.35} />
              <GlbModel url="/models/furniture/chair.glb" position={[0.25, 0, 0.85]} rotation={[0, Math.PI, 0]} targetSize={0.78} />
              <GlbModel url="/models/furniture/chair.glb" position={[0.92, 0, 0.12]} rotation={[0, -Math.PI / 2, 0]} targetSize={0.78} />
            </Suspense>
            {/* Family Hotpot Bowl on Dining Table + Rising Steam */}
            <group position={[0.12, 0.78, 0.08]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.22, 0.18, 0.14, 20]} />
                <meshStandardMaterial color="#dc2626" roughness={0.35} />
              </mesh>
              <mesh position={[0, 0.06, 0]}>
                <cylinderGeometry args={[0.19, 0.19, 0.025, 20]} />
                <meshStandardMaterial color="#fb923c" roughness={0.35} />
              </mesh>
              <SteamWisps3D position={[0, 0.12, 0]} ecoMode={ecoMode} scale={0.95} />
            </group>
            {/* Colorful Fruit Basket */}
            <group position={[0.46, 0.76, 0.24]}>
              <mesh position={[-0.05, 0.06, 0]} castShadow>
                <sphereGeometry args={[0.075, 12, 12]} />
                <meshStandardMaterial color="#ef4444" roughness={0.4} />
              </mesh>
              <mesh position={[0.06, 0.055, 0.03]} castShadow>
                <sphereGeometry args={[0.07, 12, 12]} />
                <meshStandardMaterial color="#facc15" roughness={0.4} />
              </mesh>
              <mesh position={[0.0, 0.06, -0.06]} castShadow>
                <sphereGeometry args={[0.07, 12, 12]} />
                <meshStandardMaterial color="#22c55e" roughness={0.4} />
              </mesh>
            </group>
          </RoomStation>
        )}

        {/* STATION 2: 💎 KÉT SẮT & TÀI SẢN (Data-driven 3D: Thỏi Vàng + Đất/Sổ Đỏ + Heo Đất/Tiền Mặt) */}
        {isCategoryForMember('savings', activeMember) && (
          <RoomStation
            position={[1.7, 0, -1.4]}
            labelPosition={[0, 2.3, 0]}
            emoji="💎"
            label="Tài sản & Tiết kiệm"
            amount={balance3D.totalAssets}
            accentColor="#10b981"
            isSelected={selectedCategory === 'savings'}
            onSelect={() => onSelectCategory('savings')}
          >
            {/* Emerald Vault Safe */}
            <RoundedBox args={[0.96, 0.96, 0.84]} radius={0.1} position={[0.35, 0.48, -0.35]} castShadow>
              <meshStandardMaterial color="#059669" roughness={0.32} metalness={0.35} />
            </RoundedBox>
            <mesh position={[0.35, 0.52, 0.09]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.19, 0.19, 0.06, 20]} />
              <meshStandardMaterial color="#fde047" metalness={0.8} roughness={0.18} />
            </mesh>

            {/* Dynamic 3D Gold Bar Pyramid (grows from 1 -> 6 bars with goldAssets!) */}
            <group position={[0.35, 0.99, -0.35]}>
              {(
                [
                  [-0.24, 0.055, 0.1],
                  [0.0, 0.055, 0.1],
                  [0.24, 0.055, 0.1],
                  [-0.12, 0.17, 0.1],
                  [0.12, 0.17, 0.1],
                  [0.0, 0.285, 0.1],
                ] as [number, number, number][]
              )
                .slice(0, goldBarCount)
                .map((pos, idx) => (
                  <RoundedBox
                    key={idx}
                    args={[0.22, 0.105, 0.15]}
                    radius={0.022}
                    position={pos}
                    castShadow
                  >
                    <meshStandardMaterial
                      color={idx === goldBarCount - 1 ? '#fde047' : '#facc15'}
                      emissive="#f59e0b"
                      emissiveIntensity={balance3D.goldAssets > 0 ? 0.28 : 0.06}
                      metalness={0.88}
                      roughness={0.15}
                    />
                  </RoundedBox>
                ))}
            </group>

            {/* Dynamic Land Plot + Floating Red Sổ Đỏ Deeds (grows with landAssets!) */}
            <group position={[-0.68, 0.06, -0.38]}>
              <RoundedBox args={[0.76, 0.12, 0.64]} radius={0.04} castShadow>
                <meshStandardMaterial
                  color={balance3D.landAssets > 0 ? '#22c55e' : '#86efac'}
                  roughness={0.65}
                />
              </RoundedBox>
              {/* Mini Villa on Land Plot */}
              <RoundedBox args={[0.26, 0.22, 0.24]} radius={0.03} position={[-0.14, 0.17, -0.06]} castShadow>
                <meshStandardMaterial color="#fef3c7" roughness={0.55} />
              </RoundedBox>
              <mesh position={[-0.14, 0.34, -0.06]} rotation={[0, Math.PI / 4, 0]} castShadow>
                <coneGeometry args={[0.22, 0.18, 4]} />
                <meshStandardMaterial color="#ef4444" roughness={0.45} />
              </mesh>
              {/* Mini Tree when landAssets > 0 */}
              {balance3D.landAssets > 0 && (
                <group position={[-0.22, 0.12, 0.18]}>
                  <mesh position={[0, 0.08, 0]}>
                    <cylinderGeometry args={[0.025, 0.03, 0.16, 8]} />
                    <meshStandardMaterial color="#92400e" />
                  </mesh>
                  <mesh position={[0, 0.2, 0]} castShadow>
                    <sphereGeometry args={[0.1, 10, 10]} />
                    <meshStandardMaterial color="#16a34a" />
                  </mesh>
                </group>
              )}
              {/* Stacked Floating Crimson Sổ Đỏ */}
              <Float speed={2.4} floatIntensity={0.12} rotationIntensity={0.16}>
                <group position={[0.18, 0.44, 0.08]} rotation={[0, -0.25, 0.08]}>
                  {Array.from({ length: landDeedCount }).map((_, i) => (
                    <RoundedBox
                      key={i}
                      args={[0.26, 0.34, 0.035]}
                      radius={0.014}
                      position={[i * 0.045, i * 0.02, -i * 0.045]}
                      castShadow
                    >
                      <meshStandardMaterial
                        color="#dc2626"
                        emissive="#b91c1c"
                        emissiveIntensity={balance3D.landAssets > 0 ? 0.35 : 0.1}
                        roughness={0.35}
                      />
                    </RoundedBox>
                  ))}
                </group>
              </Float>
            </group>

            {/* Pink Piggy Bank scaling smoothly with Cash/Savings */}
            <group position={[-0.58, 0.32 * piggyScale, 0.44]} rotation={[0, 0.45, 0]} scale={piggyScale}>
              <mesh castShadow scale={[1.25, 0.95, 0.95]}>
                <sphereGeometry args={[0.3, 24, 24]} />
                <meshStandardMaterial color="#f472b6" roughness={0.3} />
              </mesh>
              <mesh position={[0.36, -0.02, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
                <cylinderGeometry args={[0.095, 0.105, 0.09, 16]} />
                <meshStandardMaterial color="#f9a8d4" roughness={0.35} />
              </mesh>
            </group>

            <CoinStackInstanced key={coinCount} count={coinCount} />
            <GoldSparkles3D position={[0.35, 1.25, -0.35]} ecoMode={ecoMode} />

            {/* Compact Live Breakdown Pill (Đất • Vàng • Tiền mặt) */}
            {(balance3D.landAssets > 0 || balance3D.goldAssets > 0) && (
              <Html position={[0, 1.88, 0]} center zIndexRange={[9, 0]}>
                <div className="pointer-events-none flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-950/85 text-white text-[10px] font-bold shadow-md whitespace-nowrap">
                  {balance3D.landAssets > 0 && <span>🏞️ {formatShortVND(balance3D.landAssets)}</span>}
                  {balance3D.goldAssets > 0 && <span>🪙 {formatShortVND(balance3D.goldAssets)}</span>}
                  {balance3D.cashAssets > 0 && <span>💵 {formatShortVND(balance3D.cashAssets)}</span>}
                </div>
              </Html>
            )}
          </RoomStation>
        )}

        {/* STATION 3: 💳 BÀN SỔ NỢ & THẺ TÍN DỤNG 3D (Data-driven: Hồ sơ nợ + Thanh tiến độ + Thẻ tím) */}
        {isCategoryForMember('debt', activeMember) && (
          <RoomStation
            position={[-1.55, 0, 1.55]}
            labelPosition={[0, 2.2, 0]}
            emoji={balance3D.allDebtsCleared ? '🏆' : '💳'}
            label={balance3D.allDebtsCleared ? 'Sạch Nợ Dài Hạn!' : 'Nợ & Thẻ tín dụng'}
            amount={displayedDebtAmount}
            accentColor={balance3D.allDebtsCleared ? '#10b981' : '#e11d48'}
            isSelected={selectedCategory === 'debt'}
            onSelect={() => onSelectCategory('debt')}
          >
            <Suspense fallback={null}>
              <GlbModel url="/models/furniture/desk.glb" position={[0, 0, 0]} targetSize={1.45} />
              <GlbModel url="/models/furniture/lamp.glb" position={[-0.4, 0.72, -0.15]} targetSize={0.5} />
            </Suspense>

            {/* Dynamic Stacked Loan Folders on Desk (color-coded by debt type!) OR Emerald Debt-Free Trophy */}
            {balance3D.allDebtsCleared ? (
              <Float speed={2.4} floatIntensity={0.14} rotationIntensity={0.4}>
                <mesh position={[0.28, 0.98, 0.02]} castShadow>
                  <cylinderGeometry args={[0.14, 0.07, 0.26, 16]} />
                  <meshStandardMaterial
                    color="#10b981"
                    emissive="#059669"
                    emissiveIntensity={0.45}
                    metalness={0.75}
                    roughness={0.2}
                  />
                </mesh>
              </Float>
            ) : (
              <group position={[0.26, 0.74, 0.04]}>
                {(balance3D.activeDebts.length > 0
                  ? balance3D.activeDebts.slice(0, 4)
                  : [{ id: 'default', type: 'bank_loan' as const }]
                ).map((d, idx) => {
                  const color =
                    d.type === 'cash_debt'
                      ? '#f97316'
                      : d.type === 'installment'
                        ? '#8b5cf6'
                        : '#e11d48';
                  return (
                    <RoundedBox
                      key={d.id}
                      args={[0.38, 0.06, 0.28]}
                      radius={0.012}
                      position={[0, idx * 0.068, 0]}
                      rotation={[0, (idx % 2 === 0 ? 1 : -1) * 0.08, 0]}
                      castShadow
                    >
                      <meshStandardMaterial color={color} roughness={0.45} />
                    </RoundedBox>
                  );
                })}
              </group>
            )}

            {/* 3D Debt Payoff Progress Bar on Desk Front (when long-term debts exist) */}
            {balance3D.debtOriginal > 0 && (
              <group position={[0, 0.56, 0.42]}>
                <RoundedBox args={[0.96, 0.09, 0.04]} radius={0.02}>
                  <meshStandardMaterial color="#fda4af" roughness={0.5} />
                </RoundedBox>
                {balance3D.debtPaidRatio > 0.02 && (
                  <RoundedBox
                    args={[0.94 * balance3D.debtPaidRatio, 0.075, 0.05]}
                    radius={0.015}
                    position={[-(0.94 * (1 - balance3D.debtPaidRatio)) / 2, 0, 0.01]}
                  >
                    <meshStandardMaterial
                      color="#10b981"
                      emissive="#10b981"
                      emissiveIntensity={0.4}
                    />
                  </RoundedBox>
                )}
              </group>
            )}

            {/* Floating Metallic 3D Credit Card (bright violet when active in period, calm teal when 0đ) */}
            <Float speed={balance3D.monthlyCreditCard > 0 ? 2.8 : 1.6} floatIntensity={0.16} rotationIntensity={0.25}>
              <group position={[-0.02, 1.38, 0.12]} rotation={[0.15, 0.35, -0.06]}>
                <RoundedBox args={[0.56, 0.35, 0.03]} radius={0.03} castShadow>
                  <meshStandardMaterial
                    color={balance3D.monthlyCreditCard > 0 ? '#7c3aed' : '#475569'}
                    emissive={balance3D.monthlyCreditCard > 0 ? '#6d28d9' : '#1e293b'}
                    emissiveIntensity={balance3D.monthlyCreditCard > 0 ? 0.35 : 0.1}
                    metalness={0.58}
                    roughness={0.2}
                  />
                </RoundedBox>
                <mesh position={[-0.14, 0.03, 0.018]}>
                  <boxGeometry args={[0.1, 0.08, 0.01]} />
                  <meshStandardMaterial color="#facc15" metalness={0.85} roughness={0.2} />
                </mesh>
                <mesh position={[0, -0.09, 0.018]}>
                  <boxGeometry args={[0.42, 0.035, 0.008]} />
                  <meshStandardMaterial color="#e9d5ff" roughness={0.4} />
                </mesh>
              </group>
            </Float>

            {/* Compact Live Breakdown Pill (Dư nợ gốc • Thẻ tháng này) */}
            {(balance3D.debtRemaining > 0 || balance3D.monthlyCreditCard > 0) && (
              <Html position={[0, 1.82, 0]} center zIndexRange={[9, 0]}>
                <div className="pointer-events-none flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-950/85 text-white text-[10px] font-bold shadow-md whitespace-nowrap">
                  {balance3D.debtRemaining > 0 && (
                    <span>🏦 Nợ: {formatShortVND(balance3D.debtRemaining)}</span>
                  )}
                  {balance3D.monthlyCreditCard > 0 && (
                    <span>💳 Thẻ: {formatShortVND(balance3D.monthlyCreditCard)}</span>
                  )}
                </div>
              </Html>
            )}
          </RoomStation>
        )}

        {/* STATION 4: ⚡ TỦ ĐIỆN, NƯỚC & WIFI */}
        {isCategoryForMember('utilities', activeMember) && (
          <RoomStation
            position={[1.75, 0, 1.55]}
            labelPosition={[0.45, 1.15, 0.35]}
            emoji="⚡"
            label="Điện, Nước & WiFi"
            amount={totals.utilities}
            accentColor="#eab308"
            isSelected={selectedCategory === 'utilities'}
            onSelect={() => onSelectCategory('utilities')}
          >
            <RoundedBox args={[1.05, 0.72, 0.56]} radius={0.08} position={[0, 0.36, 0]} castShadow>
              <meshStandardMaterial color="#fef9c3" roughness={0.55} />
            </RoundedBox>
            <RoundedBox args={[0.38, 0.42, 0.12]} radius={0.04} position={[-0.25, 0.92, 0]} castShadow>
              <meshStandardMaterial color="#facc15" roughness={0.35} />
            </RoundedBox>
            <mesh position={[-0.25, 0.95, 0.07]}>
              <boxGeometry args={[0.24, 0.14, 0.02]} />
              <meshStandardMaterial color="#0f172a" emissive="#22c55e" emissiveIntensity={0.65} />
            </mesh>
            <RoundedBox args={[0.42, 0.12, 0.28]} radius={0.04} position={[0.26, 0.78, 0]} castShadow>
              <meshStandardMaterial color="#1e293b" roughness={0.3} metalness={0.2} />
            </RoundedBox>
            <mesh position={[0.14, 1.0, -0.08]} rotation={[0, 0, 0.15]}>
              <cylinderGeometry args={[0.018, 0.018, 0.38, 8]} />
              <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.45} />
            </mesh>
            <mesh position={[0.38, 1.0, -0.08]} rotation={[0, 0, -0.15]}>
              <cylinderGeometry args={[0.018, 0.018, 0.38, 8]} />
              <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.45} />
            </mesh>
            <Float speed={2.6} floatIntensity={0.14} rotationIntensity={0}>
              <mesh position={[0, 1.38, 0]}>
                <sphereGeometry args={[0.11, 14, 14]} />
                <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.4} />
              </mesh>
            </Float>
          </RoomStation>
        )}

        {/* STATION 5: 🎁 PHỤ DƯỠNG & BIẾU NỘI / NGOẠI */}
        {isCategoryForMember('shop_gifts', activeMember) && (
          <RoomStation
            position={[0, 0, 2.25]}
            labelPosition={[0, 1.55, 0]}
            emoji="🎁"
            label="Biếu Nội / Ngoại"
            amount={totals.gifts}
            accentColor="#14b8a6"
            isSelected={selectedCategory === 'shop_gifts'}
            onSelect={() => onSelectCategory('shop_gifts')}
          >
            <Suspense fallback={null}>
              <GlbModel url="/models/holiday/present-a.glb" position={[-0.3, 0, 0.08]} targetSize={0.78} />
              <GlbModel url="/models/holiday/present-b.glb" position={[0.34, 0, 0.16]} targetSize={0.68} />
              <GlbModel url="/models/holiday/present-a.glb" position={[0.04, 0, -0.3]} rotation={[0, 0.5, 0]} targetSize={0.6} />
            </Suspense>
          </RoomStation>
        )}

        {/* Active Family Member */}
        <ChibiCharacter
          member={activeMemberObj}
          isSelected={true}
          position={[0, 0.04, 0.35]}
          rotation={[0, 0.25, 0]}
          scale={0.88}
        />

        <ContactShadows frames={1} position={[0, 0.01, 0]} opacity={0.32} scale={10} blur={2} far={4} />
      </group>

      <RoomCameraRig cameraPos={HOME_CAMERA_POS} minDistance={5.0} maxDistance={18} />
    </>
  );
}
