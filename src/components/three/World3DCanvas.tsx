import { Suspense, lazy, useEffect } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import type { DreamGoal, MemberFilter, Transaction, ZoneId } from '../../types/finance';
import { FamilyIsland3D } from './FamilyIsland3D';
import { CanvasPerf } from './CanvasPerf';
import type { TimeOfDay } from './SceneLighting';
import type { SeasonPref } from '../../lib/worldMeta';
import type { ActiveCelebration } from './EventCelebration3D';
import { OPTIMAL_DPR, OPTIMAL_GL_CONFIG } from '../../lib/devicePerf';

const HomeRoom3D = lazy(() =>
  import('./rooms/HomeRoom3D').then((m) => ({ default: m.HomeRoom3D }))
);
const DailyRoom3D = lazy(() =>
  import('./rooms/DailyRoom3D').then((m) => ({ default: m.DailyRoom3D }))
);
const GarageRoom3D = lazy(() =>
  import('./rooms/GarageRoom3D').then((m) => ({ default: m.GarageRoom3D }))
);
const ShopRoom3D = lazy(() =>
  import('./rooms/ShopRoom3D').then((m) => ({ default: m.ShopRoom3D }))
);
const EducationRoom3D = lazy(() =>
  import('./rooms/EducationRoom3D').then((m) => ({ default: m.EducationRoom3D }))
);
const TravelRoom3D = lazy(() =>
  import('./rooms/TravelRoom3D').then((m) => ({ default: m.TravelRoom3D }))
);

/**
 * Registers an on-demand synchronous WebGL snapshot callback without needing preserveDrawingBuffer: true
 * (keeps 100% mobile GPU fill-rate performance during normal gameplay!).
 */
function PostcardBridge({
  onRegisterCapture,
}: {
  onRegisterCapture?: (fn: (() => string) | null) => void;
}) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);

  useEffect(() => {
    if (!onRegisterCapture) return;
    onRegisterCapture(() => {
      gl.render(scene, camera);
      return gl.domElement.toDataURL('image/png');
    });
    return () => onRegisterCapture(null);
  }, [gl, scene, camera, onRegisterCapture]);

  return null;
}

interface World3DCanvasProps {
  activeWorld: 'island' | ZoneId;
  activeMember: MemberFilter;
  selectedZone: ZoneId | null;
  selectedCategory: string | null;
  transactions: Transaction[];
  cumulativeSavings: number;
  dreamGoal: DreamGoal;
  winieSavings: number;
  winieGoal: DreamGoal;
  monthlyBudget: number;
  selectedMonth: number;
  seasonOverride?: SeasonPref;
  activeCelebration?: ActiveCelebration | null;
  timeOfDay: TimeOfDay;
  show3DBars: boolean;
  paused: boolean;
  ecoMode: boolean;
  onSelectZone: (zone: ZoneId | null) => void;
  onSelectCategory: (cat: string | null) => void;
  onOpenGoal: () => void;
  onOpenWiniePiggy: () => void;
  onOpenEvents?: () => void;
  onEnterForest?: () => void;
  onRegisterCapture?: (fn: (() => string) | null) => void;
}

/**
 * Single Persistent WebGL <Canvas> shared across the Main Island and all 5 Interior Rooms!
 * Eliminates WebGL context teardown/re-creation and shader recompilation stalls when entering/exiting rooms.
 */
export function World3DCanvas({
  activeWorld,
  activeMember,
  selectedZone,
  selectedCategory,
  transactions,
  cumulativeSavings,
  dreamGoal,
  winieSavings,
  winieGoal,
  monthlyBudget,
  selectedMonth,
  seasonOverride = 'auto',
  activeCelebration = null,
  timeOfDay,
  show3DBars,
  paused,
  ecoMode,
  onSelectZone,
  onSelectCategory,
  onOpenGoal,
  onOpenWiniePiggy,
  onOpenEvents,
  onEnterForest,
  onRegisterCapture,
}: World3DCanvasProps) {
  return (
    <Canvas
      shadows
      frameloop={paused ? 'never' : ecoMode ? 'demand' : 'always'}
      dpr={OPTIMAL_DPR}
      gl={OPTIMAL_GL_CONFIG}
      camera={{ position: [11.5, 9.8, 12.6], fov: 40 }}
      className="w-full h-full touch-none"
      onPointerMissed={() => {
        if (activeWorld === 'island') {
          if (selectedZone) onSelectZone(null);
        } else if (selectedCategory) {
          onSelectCategory(null);
        }
      }}
    >
      <CanvasPerf ecoMode={ecoMode} paused={paused} />
      <PostcardBridge onRegisterCapture={onRegisterCapture} />

      {activeWorld === 'island' && (
        <FamilyIsland3D
          activeMember={activeMember}
          selectedZone={selectedZone}
          transactions={transactions}
          cumulativeSavings={cumulativeSavings}
          dreamGoal={dreamGoal}
          winieSavings={winieSavings}
          winieGoal={winieGoal}
          monthlyBudget={monthlyBudget}
          selectedMonth={selectedMonth}
          seasonOverride={seasonOverride}
          activeCelebration={activeCelebration}
          timeOfDay={timeOfDay}
          show3DBars={show3DBars}
          ecoMode={ecoMode}
          onSelectZone={onSelectZone}
          onOpenGoal={onOpenGoal}
          onOpenWiniePiggy={onOpenWiniePiggy}
          onOpenEvents={onOpenEvents}
          onEnterForest={onEnterForest}
        />
      )}

      <Suspense fallback={null}>
        {activeWorld === 'home' && (
          <HomeRoom3D
            activeMember={activeMember}
            selectedCategory={selectedCategory}
            transactions={transactions}
            ecoMode={ecoMode}
            onSelectCategory={onSelectCategory}
          />
        )}

        {activeWorld === 'daily' && (
          <DailyRoom3D
            activeMember={activeMember}
            selectedCategory={selectedCategory}
            transactions={transactions}
            ecoMode={ecoMode}
            onSelectCategory={onSelectCategory}
          />
        )}

        {(activeWorld === 'car' || activeWorld === 'motorbike') && (
          <GarageRoom3D
            vehicleType={activeWorld}
            activeMember={activeMember}
            selectedCategory={selectedCategory}
            transactions={transactions}
            ecoMode={ecoMode}
            onSelectCategory={onSelectCategory}
          />
        )}

        {activeWorld === 'shopping' && (
          <ShopRoom3D
            activeMember={activeMember}
            selectedCategory={selectedCategory}
            transactions={transactions}
            ecoMode={ecoMode}
            onSelectCategory={onSelectCategory}
          />
        )}

        {activeWorld === 'education' && (
          <EducationRoom3D
            activeMember={activeMember}
            selectedCategory={selectedCategory}
            transactions={transactions}
            ecoMode={ecoMode}
            onSelectCategory={onSelectCategory}
          />
        )}

        {activeWorld === 'travel' && (
          <TravelRoom3D
            activeMember={activeMember}
            selectedCategory={selectedCategory}
            transactions={transactions}
            ecoMode={ecoMode}
            onSelectCategory={onSelectCategory}
          />
        )}
      </Suspense>
    </Canvas>
  );
}
