import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Bell,
  Bike,
  Car,
  Eye,
  EyeOff,
  Moon,
  PiggyBank,
  Plus,
  Repeat,
  Settings,
  Shield,
  Sun,
  Sunrise,
  Users,
  X,
} from 'lucide-react';
import {
  filterTransactionsByPeriod,
  isIncomeTransaction,
  useFinanceStore,
} from './store/useFinanceStore';
import { FamilyGate } from './components/ui/FamilyGate';
import { resolveTimeOfDay, type TimeOfDay } from './components/three/SceneLighting';
import { getSeasonMeta } from './components/three/SeasonalDecorations';
import { ZoneDetailDrawer } from './components/ui/ZoneDetailDrawer';
import { QuickAddModal } from './components/ui/QuickAddModal';
import { PeriodPill } from './components/ui/PeriodPill';
import { UndoToast } from './components/ui/UndoToast';
import { usePageVisible } from './lib/devicePerf';
import {
  FAMILY_MEMBERS,
  ZONES,
  formatShortVND,
  formatVND,
  type ZoneId,
} from './types/finance';

// Lazy-load 3D worlds & secondary modals for instant mobile TTI!
const MemberSelectOverlay = lazy(() =>
  import('./components/ui/MemberSelectOverlay').then((m) => ({ default: m.MemberSelectOverlay }))
);
const FamilyIsland3D = lazy(() =>
  import('./components/three/FamilyIsland3D').then((m) => ({ default: m.FamilyIsland3D }))
);
const HomeRoom3D = lazy(() =>
  import('./components/three/rooms/HomeRoom3D').then((m) => ({ default: m.HomeRoom3D }))
);
const GarageRoom3D = lazy(() =>
  import('./components/three/rooms/GarageRoom3D').then((m) => ({ default: m.GarageRoom3D }))
);
const ShopRoom3D = lazy(() =>
  import('./components/three/rooms/ShopRoom3D').then((m) => ({ default: m.ShopRoom3D }))
);
const EducationRoom3D = lazy(() =>
  import('./components/three/rooms/EducationRoom3D').then((m) => ({ default: m.EducationRoom3D }))
);
const TravelRoom3D = lazy(() =>
  import('./components/three/rooms/TravelRoom3D').then((m) => ({ default: m.TravelRoom3D }))
);
const ReportModal = lazy(() =>
  import('./components/ui/ReportModal').then((m) => ({ default: m.ReportModal }))
);
const RecurringModal = lazy(() =>
  import('./components/ui/RecurringModal').then((m) => ({ default: m.RecurringModal }))
);
const FamilySettingsModal = lazy(() =>
  import('./components/ui/FamilySettingsModal').then((m) => ({ default: m.FamilySettingsModal }))
);

export default function App() {
  const {
    session,
    screen,
    activeMember,
    activeWorld,
    selectedCategory,
    periodMode,
    selectedYear,
    selectedMonth,
    showIncome,
    memberNames,
    recurringTemplates,
    quickAddOpen,
    transactions,
    hydrate,
    syncNow,
    setScreen,
    setActiveMember,
    enterWorld,
    setSelectedCategory,
    toggleShowIncome,
    openQuickAdd,
  } = useFinanceStore();

  const [portalTarget, setPortalTarget] = useState<ZoneId | null>(null);
  const [isFading, setIsFading] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [recurringOpen, setRecurringOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [reminderDismissed, setReminderDismissed] = useState(false);
  const [timePref, setTimePref] = useState<'auto' | TimeOfDay>('auto');
  const [show3DBars, setShow3DBars] = useState(false);

  const activeTimeOfDay = resolveTimeOfDay(timePref);
  const cycleTimeTheme = () => {
    setTimePref((prev) =>
      prev === 'auto' ? 'night' : prev === 'night' ? 'sunset' : prev === 'sunset' ? 'day' : 'auto'
    );
  };

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  // Auto-sync with Neon Cloud when switching back to the app on mobile
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void syncNow();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [syncNow]);

  const handleEnterZoneWorld = (zone: ZoneId | null) => {
    if (!zone) return;
    setPortalTarget(zone);
    setTimeout(() => setIsFading(true), 220);
    setTimeout(() => {
      enterWorld(zone);
      setPortalTarget(null);
      setTimeout(() => setIsFading(false), 120);
    }, 460);
  };

  const handleBackToIsland = () => {
    setIsFading(true);
    setTimeout(() => {
      enterWorld('island');
      setTimeout(() => setIsFading(false), 120);
    }, 220);
  };

  const periodTransactions = useMemo(
    () => filterTransactionsByPeriod(transactions, periodMode, selectedYear, selectedMonth),
    [transactions, periodMode, selectedYear, selectedMonth]
  );

  const filteredTx = useMemo(
    () =>
      activeMember === 'all'
        ? periodTransactions
        : periodTransactions.filter((t) => t.member_id === activeMember),
    [periodTransactions, activeMember]
  );

  const totalSpent = useMemo(
    () =>
      filteredTx
        .filter((t) => !isIncomeTransaction(t) && t.category !== 'savings')
        .reduce((s, t) => s + t.amount, 0),
    [filteredTx]
  );

  const totalSavings = useMemo(
    () =>
      filteredTx
        .filter((t) => !isIncomeTransaction(t) && t.category === 'savings')
        .reduce((s, t) => s + t.amount, 0),
    [filteredTx]
  );

  const totalIncome = useMemo(
    () => filteredTx.filter((t) => isIncomeTransaction(t)).reduce((s, t) => s + t.amount, 0),
    [filteredTx]
  );

  // Smart upcoming bill reminder (shows bills due within next 3 days that aren't logged this month yet)
  const upcomingBills = useMemo(() => {
    const now = new Date();
    const today = now.getDate();
    const currentMonthTx = filterTransactionsByPeriod(
      transactions,
      'month',
      now.getFullYear(),
      now.getMonth()
    );

    return recurringTemplates.filter((tpl) => {
      if (tpl.tx_type !== 'expense' || !tpl.due_day) return false;
      const diff = tpl.due_day - today;
      if (diff < 0 || diff > 3) return false;
      // Hide if a matching category + similar note was already recorded this month
      const alreadyPaid = currentMonthTx.some(
        (tx) => tx.category === tpl.category && tx.amount === tpl.amount
      );
      return !alreadyPaid;
    });
  }, [recurringTemplates, transactions]);

  if (screen === 'gate' || !session) {
    return <FamilyGate />;
  }

  if (screen === 'select_member') {
    return (
      <Suspense fallback={<div className="w-full h-full bg-sky-100" />}>
        <MemberSelectOverlay />
      </Suspense>
    );
  }

  const isInsideRoom = activeWorld !== 'island';
  const activeZoneMeta = isInsideRoom ? ZONES[activeWorld] : null;
  const isInGarage = activeWorld === 'car' || activeWorld === 'motorbike';
  const seasonMeta = getSeasonMeta(selectedMonth);
  const pageVisible = usePageVisible();

  // Pause 3D WebGL loop completely (0% GPU/battery) when backgrounded or while typing in modals/drawers!
  const isCanvasPaused =
    !pageVisible ||
    quickAddOpen ||
    reportOpen ||
    recurringOpen ||
    settingsOpen ||
    Boolean(selectedCategory);

  return (
    <div className="relative w-full h-full overflow-hidden">
      {/* 3D World Renderer: Main Island OR Lazy-Loaded Interior 3D Room */}
      <div className="absolute inset-0">
        <Suspense fallback={<div className="w-full h-full bg-sky-100" />}>
          {activeWorld === 'island' && (
            <FamilyIsland3D
              activeMember={activeMember}
              selectedZone={portalTarget}
              transactions={periodTransactions}
              monthlyBudget={
                periodMode === 'year' ? session.monthly_budget * 12 : session.monthly_budget
              }
              selectedMonth={selectedMonth}
              timeOfDay={activeTimeOfDay}
              show3DBars={show3DBars}
              paused={isCanvasPaused}
              onSelectZone={handleEnterZoneWorld}
            />
          )}

          {activeWorld === 'home' && (
            <HomeRoom3D
              activeMember={activeMember}
              selectedCategory={selectedCategory}
              transactions={periodTransactions}
              paused={isCanvasPaused}
              onSelectCategory={setSelectedCategory}
            />
          )}

          {(activeWorld === 'car' || activeWorld === 'motorbike') && (
            <GarageRoom3D
              vehicleType={activeWorld}
              activeMember={activeMember}
              selectedCategory={selectedCategory}
              transactions={periodTransactions}
              paused={isCanvasPaused}
              onSelectCategory={setSelectedCategory}
            />
          )}

          {activeWorld === 'shopping' && (
            <ShopRoom3D
              activeMember={activeMember}
              selectedCategory={selectedCategory}
              transactions={periodTransactions}
              paused={isCanvasPaused}
              onSelectCategory={setSelectedCategory}
            />
          )}

          {activeWorld === 'education' && (
            <EducationRoom3D
              activeMember={activeMember}
              selectedCategory={selectedCategory}
              transactions={periodTransactions}
              paused={isCanvasPaused}
              onSelectCategory={setSelectedCategory}
            />
          )}

          {activeWorld === 'travel' && (
            <TravelRoom3D
              activeMember={activeMember}
              selectedCategory={selectedCategory}
              transactions={periodTransactions}
              paused={isCanvasPaused}
              onSelectCategory={setSelectedCategory}
            />
          )}
        </Suspense>
      </div>

      {/* Smooth Portal Transition Veil */}
      <div
        className={`pointer-events-none fixed inset-0 z-40 bg-white transition-opacity duration-300 ${
          isFading ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Top Glass HUD (Mobile-first 2-row layout: NEVER overflows 390px!) */}
      <div className="pointer-events-none absolute top-0 left-0 right-0 z-20 p-3 flex flex-col gap-2 max-w-full">
        {/* Row 1: Back + PeriodPill + 3 Action Icons */}
        <div className="flex items-center justify-between gap-1.5">
          <button
            type="button"
            onClick={isInsideRoom ? handleBackToIsland : () => setScreen('select_member')}
            className="pointer-events-auto flex items-center gap-1 px-3 h-10 rounded-2xl bg-white/90 backdrop-blur-md shadow-md border border-white/80 text-slate-800 font-bold text-xs hover:bg-white shrink-0 cursor-pointer"
            title={isInsideRoom ? 'Về bản đồ' : 'Đổi người'}
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isInsideRoom ? 'Về bản đồ' : 'Đổi người'}</span>
          </button>

          <div className="pointer-events-auto flex items-center gap-1.5">
            <PeriodPill />
            <div className="flex items-center gap-0.5 p-1 rounded-2xl bg-white/90 backdrop-blur-md shadow-md border border-white/80">
              <button
                type="button"
                onClick={() => setReportOpen(true)}
                title="Báo cáo nhanh & Xuất Excel"
                className="w-8 h-8 flex items-center justify-center rounded-xl text-indigo-600 hover:bg-indigo-50 cursor-pointer"
              >
                <BarChart3 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setRecurringOpen(true)}
                title="Khoản cố định hằng tháng"
                className="w-8 h-8 flex items-center justify-center rounded-xl text-sky-600 hover:bg-sky-50 cursor-pointer"
              >
                <Repeat className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={cycleTimeTheme}
                title={
                  timePref === 'auto'
                    ? `Đang tự động theo giờ (${activeTimeOfDay === 'night' ? 'Đêm' : activeTimeOfDay === 'sunset' ? 'Chiều' : 'Ngày'}) — Bấm để đổi`
                    : 'Bấm để đổi cảnh Sáng / Chiều / Đêm / Tự động'
                }
                className="w-8 h-8 flex items-center justify-center rounded-xl text-amber-500 hover:bg-amber-50 cursor-pointer"
              >
                {activeTimeOfDay === 'night' ? (
                  <Moon className="w-4 h-4 text-indigo-600" />
                ) : activeTimeOfDay === 'sunset' ? (
                  <Sunrise className="w-4 h-4 text-orange-500" />
                ) : (
                  <Sun className="w-4 h-4 text-amber-500" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                title="Cài đặt gia đình"
                className="w-8 h-8 flex items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Row 2: Compact Summary Card (or Room Title + Garage Switcher) */}
        <div className="flex items-center justify-between gap-2">
          <div className="pointer-events-auto bg-white/88 backdrop-blur-md px-3.5 py-2 rounded-2xl shadow-md border border-white/80 min-w-0 flex-1 sm:flex-initial">
            {isInsideRoom && activeZoneMeta ? (
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                    Đang xem khu vực
                  </div>
                  <div className="text-sm font-extrabold text-slate-900">
                    {activeZoneMeta.emoji} {activeZoneMeta.label}
                  </div>
                </div>
                {isInGarage && (
                  <div className="flex items-center gap-1 p-0.5 rounded-xl bg-slate-100">
                    <button
                      type="button"
                      onClick={() => enterWorld('car')}
                      className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        activeWorld === 'car'
                          ? 'bg-sky-500 text-white shadow-sm'
                          : 'text-slate-600'
                      }`}
                    >
                      <Car className="w-3.5 h-3.5" /> Ô tô
                    </button>
                    <button
                      type="button"
                      onClick={() => enterWorld('motorbike')}
                      className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        activeWorld === 'motorbike'
                          ? 'bg-rose-500 text-white shadow-sm'
                          : 'text-slate-600'
                      }`}
                    >
                      <Bike className="w-3.5 h-3.5" /> Xe máy
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-100 text-sky-700">
                    <Shield className="w-3 h-3" /> {session.family_code}
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                    {seasonMeta.badge}
                  </span>
                  <span className="text-sm font-extrabold text-slate-900">
                    Chi: {formatVND(totalSpent)}
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600">
                    <PiggyBank className="w-3.5 h-3.5" /> {formatShortVND(totalSavings)}
                  </span>
                  <button
                    type="button"
                    onClick={toggleShowIncome}
                    title="Bấm để xem/ẩn Thu nhập (mặc định ẩn ***)"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 text-xs font-bold text-slate-600 hover:text-emerald-700 cursor-pointer"
                  >
                    <span>Thu: {showIncome ? formatShortVND(totalIncome) : '***'}</span>
                    {showIncome ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Row 3: Spender Switcher Pills */}
        <div className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setActiveMember('all')}
            className={`flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold shrink-0 shadow-sm border transition-all cursor-pointer ${
              activeMember === 'all'
                ? 'bg-slate-900 text-white border-slate-800'
                : 'bg-white/85 backdrop-blur-md text-slate-700 border-white/80 hover:bg-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" /> Cả nhà
          </button>
          {FAMILY_MEMBERS.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setActiveMember(m.id)}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold shrink-0 shadow-sm border transition-all cursor-pointer ${
                activeMember === m.id
                  ? 'text-white border-transparent scale-105'
                  : 'bg-white/85 backdrop-blur-md text-slate-700 border-white/80 hover:bg-white'
              }`}
              style={activeMember === m.id ? { backgroundColor: m.color } : undefined}
            >
              <span>{m.emoji}</span> {memberNames[m.id] || m.name}
            </button>
          ))}
        </div>

        {/* Smart Upcoming Bill / Credit Card Reminder Pill */}
        {!isInsideRoom && !reminderDismissed && upcomingBills.length > 0 && (
          <div className="pointer-events-auto self-start flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-amber-50/95 backdrop-blur-md border border-amber-300 shadow-md text-xs">
            <Bell className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <button
              type="button"
              onClick={() => setRecurringOpen(true)}
              className="font-bold text-amber-900 text-left hover:underline cursor-pointer"
            >
              Sắp đến hạn: {upcomingBills[0].note} (ngày {upcomingBills[0].due_day})
              {upcomingBills.length > 1 ? ` +${upcomingBills.length - 1} khoản` : ''}
            </button>
            <button
              type="button"
              onClick={() => setReminderDismissed(true)}
              className="p-0.5 text-amber-600 hover:text-amber-900 cursor-pointer"
              title="Ẩn nhắc nhở"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Bottom Hint / 3D Bars Toggle & Floating Quick Add Button */}
      {!selectedCategory && (
        <div className="pointer-events-none absolute bottom-5 inset-x-0 px-4 flex items-end justify-between gap-2 z-20">
          {!isInsideRoom ? (
            <button
              type="button"
              onClick={() => setShow3DBars((v) => !v)}
              className={`pointer-events-auto flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl shadow-md border text-xs font-extrabold transition-all cursor-pointer ${
                show3DBars
                  ? 'bg-slate-900 text-white border-slate-700'
                  : 'bg-white/88 backdrop-blur-md text-slate-700 border-white/80 hover:bg-white'
              }`}
            >
              <BarChart3 className="w-4 h-4" />
              <span>{show3DBars ? 'Tắt cột 3D' : 'Cột 3D'}</span>
            </button>
          ) : (
            <div className="bg-white/85 backdrop-blur-md px-3.5 py-2 rounded-2xl shadow-md border border-white/80 text-xs font-semibold text-slate-700">
              👆 Chạm vào từng món đồ để xem & thêm
            </div>
          )}

          <button
            type="button"
            onClick={() =>
              openQuickAdd(isInsideRoom ? { zone: activeWorld } : undefined)
            }
            className="pointer-events-auto flex items-center gap-2 px-5 py-3.5 rounded-full bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-600 hover:to-indigo-700 text-white font-bold text-sm shadow-xl shadow-sky-500/35 active:scale-95 transition-all shrink-0 cursor-pointer"
          >
            <Plus className="w-5 h-5" /> Ghi mới
          </button>
        </div>
      )}

      {/* Category Detail Bottom Sheet when tapping a 3D station inside a room */}
      {isInsideRoom && selectedCategory && (
        <ZoneDetailDrawer
          key={`${activeWorld}-${selectedCategory}`}
          zone={activeWorld}
          initialCategory={selectedCategory}
          onClose={() => setSelectedCategory(null)}
        />
      )}

      {/* Quick Add, Lazy Modals & Undo Delete Toast */}
      <QuickAddModal />
      <Suspense fallback={null}>
        {reportOpen && <ReportModal open={reportOpen} onClose={() => setReportOpen(false)} />}
        {recurringOpen && (
          <RecurringModal open={recurringOpen} onClose={() => setRecurringOpen(false)} />
        )}
        {settingsOpen && (
          <FamilySettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
        )}
      </Suspense>
      <UndoToast />
    </div>
  );
}
