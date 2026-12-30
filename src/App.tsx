import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  ArrowLeft,
  BarChart3,
  Bell,
  Bike,
  Cake,
  Camera,
  Car,
  Dices,
  Eye,
  EyeOff,
  Mic,
  Moon,
  PiggyBank,
  Plus,
  Repeat,
  Settings,
  Shield,
  Sprout,
  Sun,
  Sunrise,
  Trees,
  Users,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  filterTransactionsByPeriod,
  isIncomeTransaction,
  useFinanceStore,
} from './store/useFinanceStore';
import { FamilyGate } from './components/ui/FamilyGate';
import {
  getSeasonMeta,
  resolveCelebrationTheme,
  resolveTimeOfDay,
  type ActiveCelebration,
  type SeasonPref,
  type TimeOfDay,
} from './lib/worldMeta';
import { ZoneDetailDrawer } from './components/ui/ZoneDetailDrawer';
import { QuickAddModal } from './components/ui/QuickAddModal';
import { PeriodPill } from './components/ui/PeriodPill';
import { UndoToast } from './components/ui/UndoToast';
import { IosInstallBanner } from './components/ui/IosInstallBanner';
import { usePageVisible } from './lib/devicePerf';
import { computeQuickHabits, type QuickHabitPreset } from './lib/quickHabits';
import { playCoinSound } from './lib/soundEffects';
import {
  COMMON_MEMBER,
  FAMILY_MEMBERS,
  IMPORTANT_EVENT_META,
  WEATHER_CITIES,
  ZONES,
  computeFamilySavingsBalance,
  computeWiniePiggyBalance,
  findMatchingRecurringTransaction,
  formatDateVN,
  formatShortVND,
  formatVND,
  getImportantEventOccurrence,
  getMaintenanceStatus,
  getWeatherEmoji,
  isSavingsCategory,
  type ImportantEvent,
  type ZoneId,
} from './types/finance';

// Lazy-load 3D worlds & secondary modals for instant mobile TTI!
const MemberSelectOverlay = lazy(() =>
  import('./components/ui/MemberSelectOverlay').then((m) => ({ default: m.MemberSelectOverlay }))
);
const World3DCanvas = lazy(() =>
  import('./components/three/World3DCanvas').then((m) => ({ default: m.World3DCanvas }))
);
const ReportModal = lazy(() =>
  import('./components/ui/ReportModal').then((m) => ({ default: m.ReportModal }))
);
const RecurringModal = lazy(() =>
  import('./components/ui/RecurringModal').then((m) => ({ default: m.RecurringModal }))
);
const MaintenanceModal = lazy(() =>
  import('./components/ui/MaintenanceModal').then((m) => ({ default: m.MaintenanceModal }))
);
const ImportantEventsModal = lazy(() =>
  import('./components/ui/ImportantEventsModal').then((m) => ({
    default: m.ImportantEventsModal,
  }))
);
const FamilySettingsModal = lazy(() =>
  import('./components/ui/FamilySettingsModal').then((m) => ({ default: m.FamilySettingsModal }))
);
const DreamGoalModal = lazy(() =>
  import('./components/ui/DreamGoalModal').then((m) => ({ default: m.DreamGoalModal }))
);
const MealSpinnerModal = lazy(() =>
  import('./components/ui/MealSpinnerModal').then((m) => ({ default: m.MealSpinnerModal }))
);
const PostcardModal = lazy(() =>
  import('./components/ui/PostcardModal').then((m) => ({ default: m.PostcardModal }))
);
const VoiceExpenseModal = lazy(() =>
  import('./components/ui/VoiceExpenseModal').then((m) => ({ default: m.VoiceExpenseModal }))
);
const WiniePiggyBankModal = lazy(() =>
  import('./components/ui/WiniePiggyBankModal').then((m) => ({ default: m.WiniePiggyBankModal }))
);
const WeatherModal = lazy(() =>
  import('./components/ui/WeatherModal').then((m) => ({ default: m.WeatherModal }))
);
const TetPlannerModal = lazy(() =>
  import('./components/ui/TetPlannerModal').then((m) => ({ default: m.TetPlannerModal }))
);
const WinieForestWorld = lazy(() =>
  import('./components/three/forest/WinieForestWorld').then((m) => ({
    default: m.WinieForestWorld,
  }))
);

export default function App() {
  const {
    session,
    screen,
    activeMember,
    deviceMember,
    activeWorld,
    selectedCategory,
    periodMode,
    selectedYear,
    selectedMonth,
    showIncome,
    ecoMode,
    dreamGoal,
    winieGoal,
    memberNames,
    recurringTemplates,
    maintenanceItems,
    importantEvents,
    weather,
    weatherLocation,
    quickAddOpen,
    transactions,
    error,
    clearError,
    hydrate,
    syncNow,
    loadWeather,
    setScreen,
    setActiveMember,
    enterWorld,
    setSelectedCategory,
    toggleShowIncome,
    openQuickAdd,
    addTransaction,
    deleteTransaction,
  } = useFinanceStore(
    useShallow((s) => ({
      session: s.session,
      screen: s.screen,
      activeMember: s.activeMember,
      deviceMember: s.deviceMember,
      activeWorld: s.activeWorld,
      selectedCategory: s.selectedCategory,
      periodMode: s.periodMode,
      selectedYear: s.selectedYear,
      selectedMonth: s.selectedMonth,
      showIncome: s.showIncome,
      ecoMode: s.ecoMode,
      dreamGoal: s.dreamGoal,
      winieGoal: s.winieGoal,
      memberNames: s.memberNames,
      recurringTemplates: s.recurringTemplates,
      maintenanceItems: s.maintenanceItems,
      importantEvents: s.importantEvents,
      weather: s.weather,
      weatherLocation: s.weatherLocation,
      quickAddOpen: s.quickAddOpen,
      transactions: s.transactions,
      error: s.error,
      clearError: s.clearError,
      hydrate: s.hydrate,
      syncNow: s.syncNow,
      loadWeather: s.loadWeather,
      setScreen: s.setScreen,
      setActiveMember: s.setActiveMember,
      enterWorld: s.enterWorld,
      setSelectedCategory: s.setSelectedCategory,
      toggleShowIncome: s.toggleShowIncome,
      openQuickAdd: s.openQuickAdd,
      addTransaction: s.addTransaction,
      deleteTransaction: s.deleteTransaction,
    }))
  );

  const [portalTarget, setPortalTarget] = useState<ZoneId | null>(null);
  const [isFading, setIsFading] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [recurringOpen, setRecurringOpen] = useState(false);
  const [maintenanceOpen, setMaintenanceOpen] = useState(false);
  const [eventsOpen, setEventsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [reportInitialTab, setReportInitialTab] = useState<'overview' | 'ai'>('overview');
  const [goalOpen, setGoalOpen] = useState(false);
  const [mealOpen, setMealOpen] = useState(false);
  const [voiceAiOpen, setVoiceAiOpen] = useState(false);
  const [winiePiggyOpen, setWiniePiggyOpen] = useState(false);
  const [weatherOpen, setWeatherOpen] = useState(false);
  const [tetOpen, setTetOpen] = useState(false);
  const [postcard, setPostcard] = useState<{ dataUrl: string; blob: Blob | null } | null>(null);
  const [reminderDismissed, setReminderDismissed] = useState(false);
  const [monthStartDismissed, setMonthStartDismissed] = useState(false);
  const [maintReminderDismissed, setMaintReminderDismissed] = useState(false);
  const [eventReminderDismissed, setEventReminderDismissed] = useState(false);
  const [timePref, setTimePref] = useState<'auto' | TimeOfDay>('auto');
  const [seasonPref, setSeasonPref] = useState<SeasonPref>('auto');
  const [previewCelebration, setPreviewCelebration] = useState<ActiveCelebration | null>(null);
  const [show3DBars, setShow3DBars] = useState(false);
  const [quickToast, setQuickToast] = useState<{ label: string; txId: string | null } | null>(null);
  const quickToastTimerRef = useRef<number | null>(null);
  const captureFnRef = useRef<(() => string) | null>(null);
  const shortcutHandledRef = useRef(false);
  const habitLockRef = useRef<Record<string, number>>({});

  const registerCapture = useCallback((fn: (() => string) | null) => {
    captureFnRef.current = fn;
  }, []);

  const activeTimeOfDay = resolveTimeOfDay(timePref);
  const cycleTimeTheme = () => {
    setTimePref((prev) =>
      prev === 'auto' ? 'night' : prev === 'night' ? 'sunset' : prev === 'sunset' ? 'day' : 'auto'
    );
  };
  const cycleSeasonTheme = () => {
    setSeasonPref((prev) =>
      prev === 'auto'
        ? 'spring'
        : prev === 'spring'
          ? 'summer'
          : prev === 'summer'
            ? 'autumn'
            : prev === 'autumn'
              ? 'winter'
              : 'auto'
    );
  };

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  // Support deep-link shortcuts (e.g. iPhone Shortcuts / Back Tap / PWA shortcuts / Push notifications):
  // /?quick=1 opens QuickAddModal; /?voice=1 opens AI Voice modal; /?maintenance=1 opens MaintenanceModal;
  // /?report=ai or /?report=overview opens ReportModal.
  useEffect(() => {
    if (!session || shortcutHandledRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const wantsQuick = params.get('quick') === '1';
    const wantsVoice = params.get('voice') === '1';
    const wantsMaintenance = params.get('maintenance') === '1';
    const wantsEvents = params.get('events') === '1';
    const wantsWeather = params.get('weather') === '1';
    const reportParam = params.get('report');
    const wantsReport = reportParam === 'ai' || reportParam === 'overview';
    if (!wantsQuick && !wantsVoice && !wantsMaintenance && !wantsEvents && !wantsWeather && !wantsReport) return;

    shortcutHandledRef.current = true;
    params.delete('quick');
    params.delete('voice');
    params.delete('maintenance');
    params.delete('events');
    params.delete('weather');
    params.delete('report');
    const qs = params.toString();
    const cleanUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`;
    window.history.replaceState({}, '', cleanUrl);

    if (wantsWeather) {
      setWeatherOpen(true);
    } else if (wantsEvents) {
      setEventsOpen(true);
    } else if (wantsMaintenance) {
      setMaintenanceOpen(true);
    } else if (wantsReport) {
      setReportInitialTab(reportParam === 'ai' ? 'ai' : 'overview');
      setReportOpen(true);
    } else if (wantsVoice) {
      setVoiceAiOpen(true);
    } else if (wantsQuick) {
      openQuickAdd();
    }
  }, [session, openQuickAdd]);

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

  // Periodic real-time weather refresh every 30 minutes while app is open
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadWeather(false);
      }
    }, 30 * 60 * 1000);
    return () => window.clearInterval(id);
  }, [loadWeather]);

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
        .filter((t) => !isIncomeTransaction(t) && !isSavingsCategory(t.category))
        .reduce((s, t) => s + t.amount, 0),
    [filteredTx]
  );

  const totalSavings = useMemo(
    () =>
      filteredTx
        .filter((t) => !isIncomeTransaction(t) && isSavingsCategory(t.category))
        .reduce((s, t) => s + (t.category === 'savings_withdraw' ? -t.amount : t.amount), 0),
    [filteredTx]
  );

  // Winie's separate all-time piggy bank balance (never mixed into Ba/Me family Dream Tree)
  const winieSavings = useMemo(() => computeWiniePiggyBalance(transactions), [transactions]);

  // Cumulative family savings across all time (excluding Winie's personal piggy bank) for the 3D Dream Tree goal!
  const cumulativeSavings = useMemo(
    () => computeFamilySavingsBalance(transactions),
    [transactions]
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
      // Hide if a matching recurring bill was already recorded this month
      return !findMatchingRecurringTransaction(tpl, currentMonthTx);
    });
  }, [recurringTemplates, transactions]);

  // Early-month nudge (day 1-5): recurring templates not logged yet this month
  const monthStartMissing = useMemo(() => {
    const now = new Date();
    if (now.getDate() > 5) return [];
    const currentMonthTx = filterTransactionsByPeriod(
      transactions,
      'month',
      now.getFullYear(),
      now.getMonth()
    );
    return recurringTemplates.filter((tpl) => !findMatchingRecurringTransaction(tpl, currentMonthTx));
  }, [recurringTemplates, transactions]);

  const dueMaintenanceItems = useMemo(() => {
    return maintenanceItems
      .map((item) => ({ item, ...getMaintenanceStatus(item) }))
      .filter((x) => x.status === 'overdue' || x.status === 'due_soon')
      .sort((a, b) => a.daysLeft - b.daysLeft);
  }, [maintenanceItems]);

  const upcomingEvents = useMemo(() => {
    return importantEvents
      .map((evt) => ({ evt, info: getImportantEventOccurrence(evt) }))
      .filter((x) => x.info.status === 'today' || x.info.status === 'soon')
      .sort((a, b) => a.info.daysLeft - b.info.daysLeft);
  }, [importantEvents]);

  // Automatic 3D celebration on today's birthday / wedding / dating anniversary
  const todayCelebration = useMemo<ActiveCelebration | null>(() => {
    for (const item of upcomingEvents) {
      if (item.info.status !== 'today') continue;
      const theme = resolveCelebrationTheme(item.evt);
      if (theme) {
        return {
          event: item.evt,
          theme,
          milestoneYears: item.info.milestoneYears,
        };
      }
    }
    return null;
  }, [upcomingEvents]);

  const quickHabits = useMemo(
    () => computeQuickHabits(transactions, activeMember, deviceMember),
    [transactions, activeMember, deviceMember]
  );

  useEffect(() => {
    if (!error) return;
    const timer = window.setTimeout(() => clearError(), 6000);
    return () => window.clearTimeout(timer);
  }, [error, clearError]);

  const handleOneTapHabit = async (habit: QuickHabitPreset) => {
    // Anti double-tap: ignore repeat taps on the same habit within 2s, give instant feedback
    const nowTs = Date.now();
    if (nowTs - (habitLockRef.current[habit.id] ?? 0) < 2000) return;
    habitLockRef.current[habit.id] = nowTs;
    const created = await addTransaction({
      tx_type: 'expense',
      payment_method: 'cash',
      member_id: habit.member_id,
      zone: habit.zone,
      category: habit.category,
      amount: habit.amount,
      note: habit.note,
    });
    if (!created) return;
    playCoinSound();
    setQuickToast({
      label: `${habit.emoji} ${habit.note} (${formatShortVND(habit.amount)})`,
      txId: created.id,
    });
    if (quickToastTimerRef.current) window.clearTimeout(quickToastTimerRef.current);
    quickToastTimerRef.current = window.setTimeout(() => setQuickToast(null), 4500);
  };

  const pageVisible = usePageVisible();

  if (screen === 'gate' || !session) {
    return <FamilyGate />;
  }

  const handleVoiceSaved = (count: number, totalExp: number) => {
    setQuickToast({
      label:
        totalExp > 0
          ? `🎙️ AI đã lưu ${count} khoản (${formatShortVND(totalExp)})`
          : `🎙️ AI đã lưu ${count} khoản`,
      txId: null,
    });
    if (quickToastTimerRef.current) window.clearTimeout(quickToastTimerRef.current);
    quickToastTimerRef.current = window.setTimeout(() => setQuickToast(null), 4500);
  };

  if (screen === 'select_member') {
    return (
      <div className="relative w-full h-full overflow-hidden">
        <Suspense fallback={<div className="w-full h-full bg-sky-100" />}>
          <MemberSelectOverlay
            paused={quickAddOpen || voiceAiOpen || reportOpen}
            quickHabits={quickHabits}
            onOpenQuickAdd={() => openQuickAdd()}
            onOpenVoiceAi={() => setVoiceAiOpen(true)}
            onOneTapHabit={(h) => void handleOneTapHabit(h)}
          />
        </Suspense>

        {quickToast && (
          <div className="pointer-events-none fixed top-20 inset-x-0 z-40 flex justify-center px-4">
            <div className="pointer-events-auto flex items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-slate-900/92 text-white shadow-xl border border-slate-700 text-xs font-bold">
              <span>⚡ Đã ghi: {quickToast.label}</span>
              {quickToast.txId && (
                <button
                  type="button"
                  onClick={() => {
                    const idToUndo = quickToast.txId;
                    setQuickToast(null);
                    if (idToUndo) void deleteTransaction(idToUndo);
                  }}
                  className="px-2 py-1 rounded-lg bg-amber-400 text-slate-950 font-extrabold hover:bg-amber-300 cursor-pointer"
                >
                  Hoàn tác
                </button>
              )}
            </div>
          </div>
        )}

        {!quickAddOpen && !voiceAiOpen && !reportOpen && <IosInstallBanner />}
        <QuickAddModal />
        <Suspense fallback={null}>
          {reportOpen && (
            <ReportModal
              open={reportOpen}
              initialTab={reportInitialTab}
              onClose={() => {
                setReportOpen(false);
                setReportInitialTab('overview');
              }}
            />
          )}
          {voiceAiOpen && (
            <VoiceExpenseModal
              open={voiceAiOpen}
              onClose={() => setVoiceAiOpen(false)}
              onSaved={handleVoiceSaved}
            />
          )}
        </Suspense>
        <UndoToast />
      </div>
    );
  }

  if (screen === 'winie_forest') {
    return (
      <Suspense fallback={<div className="w-full h-full bg-emerald-100" />}>
        <WinieForestWorld onExit={() => setScreen('island')} />
      </Suspense>
    );
  }

  const isInsideRoom = activeWorld !== 'island';
  const activeZoneMeta = isInsideRoom ? ZONES[activeWorld] : null;
  const isInGarage = activeWorld === 'car' || activeWorld === 'motorbike';
  const seasonMeta = getSeasonMeta(selectedMonth, seasonPref);
  const activeCelebration = previewCelebration ?? todayCelebration;

  // Pause 3D WebGL loop completely (0% GPU/battery) when backgrounded or while typing in modals/drawers!
  const isCanvasPaused =
    !pageVisible ||
    quickAddOpen ||
    reportOpen ||
    recurringOpen ||
    maintenanceOpen ||
    eventsOpen ||
    settingsOpen ||
    goalOpen ||
    mealOpen ||
    voiceAiOpen ||
    winiePiggyOpen ||
    weatherOpen ||
    tetOpen ||
    Boolean(postcard) ||
    Boolean(selectedCategory);

  const periodLabel =
    periodMode === 'month' ? `Tháng ${selectedMonth + 1}/${selectedYear}` : `Năm ${selectedYear}`;
  const dreamPct = Math.min(
    100,
    Math.round((cumulativeSavings / Math.max(1, dreamGoal.target)) * 100)
  );

  const handleCapturePostcard = async () => {
    const snap = captureFnRef.current?.();
    if (!snap) return;
    const [{ composePolaroidPostcard }, { playSparkleSound }] = await Promise.all([
      import('./lib/postcardCapture'),
      import('./lib/soundEffects'),
    ]);
    playSparkleSound();
    const result = await composePolaroidPostcard(snap, {
      familyName: session.family_name,
      periodLabel,
      seasonBadge: seasonMeta.badge,
      cumulativeSavings,
      dreamGoal,
    });
    setPostcard(result);
  };

  return (
    <div className="relative w-full h-full overflow-hidden">
      {/* Single Persistent 3D World Canvas (Main Island + 5 Lazy-Loaded Interior Rooms) */}
      <div className="absolute inset-0">
        <Suspense fallback={<div className="w-full h-full bg-sky-100" />}>
          <World3DCanvas
            activeWorld={activeWorld}
            activeMember={activeMember}
            selectedZone={portalTarget}
            selectedCategory={selectedCategory}
            transactions={periodTransactions}
            cumulativeSavings={cumulativeSavings}
            dreamGoal={dreamGoal}
            winieSavings={winieSavings}
            winieGoal={winieGoal}
            monthlyBudget={
              periodMode === 'year' ? session.monthly_budget * 12 : session.monthly_budget
            }
            selectedMonth={selectedMonth}
            seasonOverride={seasonPref}
            activeCelebration={activeCelebration}
            timeOfDay={activeTimeOfDay}
            show3DBars={show3DBars}
            paused={isCanvasPaused}
            ecoMode={ecoMode}
            onSelectZone={handleEnterZoneWorld}
            onSelectCategory={setSelectedCategory}
            onOpenGoal={() => setGoalOpen(true)}
            onOpenWiniePiggy={() => setWiniePiggyOpen(true)}
            onOpenEvents={() => setEventsOpen(true)}
            onEnterForest={() => setScreen('winie_forest')}
            onRegisterCapture={registerCapture}
          />
        </Suspense>
      </div>

      {/* Smooth Portal Transition Veil */}
      <div
        className={`pointer-events-none fixed inset-0 z-40 bg-white transition-opacity duration-300 ${
          isFading ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Top Glass HUD (Mobile-first 2-row layout: NEVER overflows 360px-390px!) */}
      <div className="pointer-events-none absolute top-0 left-0 right-0 z-20 p-2 sm:p-3 flex flex-col gap-2 max-w-full">
        {/* Row 1: Back + PeriodPill + 6 Action Icons (fits comfortably on 360px mobile!) */}
        <div className="flex items-center justify-between gap-1 min-w-0">
          <button
            type="button"
            onClick={isInsideRoom ? handleBackToIsland : () => setScreen('select_member')}
            className="pointer-events-auto flex items-center justify-center gap-1 w-9 sm:w-auto sm:px-3 h-9 sm:h-10 rounded-2xl bg-white/90 backdrop-blur-md shadow-md border border-white/80 text-slate-800 font-bold text-[11px] sm:text-xs hover:bg-white shrink-0 cursor-pointer"
            title={isInsideRoom ? 'Về bản đồ' : 'Đổi người'}
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">{isInsideRoom ? 'Về bản đồ' : 'Đổi người'}</span>
          </button>

          <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5 min-w-0">
            <PeriodPill />
            <div className="flex items-center gap-0 sm:gap-0.5 p-0.5 sm:p-1 rounded-2xl bg-white/90 backdrop-blur-md shadow-md border border-white/80 shrink-0">
              <button
                type="button"
                onClick={() => setReportOpen(true)}
                title="Báo cáo nhanh & Xuất Excel"
                className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center rounded-xl text-indigo-600 hover:bg-indigo-50 cursor-pointer"
              >
                <BarChart3 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setRecurringOpen(true)}
                title="Khoản cố định hằng tháng"
                className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center rounded-xl text-sky-600 hover:bg-sky-50 cursor-pointer"
              >
                <Repeat className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setMaintenanceOpen(true)}
                title="Lịch bảo dưỡng xe, máy lạnh & thiết bị"
                className="relative w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center rounded-xl text-orange-600 hover:bg-orange-50 cursor-pointer"
              >
                <Wrench className="w-4 h-4" />
                {dueMaintenanceItems.length > 0 && (
                  <span
                    className={`absolute top-1 right-1 w-2 h-2 rounded-full ring-2 ring-white ${
                      dueMaintenanceItems[0].status === 'overdue'
                        ? 'bg-rose-500 animate-pulse'
                        : 'bg-amber-500'
                    }`}
                  />
                )}
              </button>
              <button
                type="button"
                onClick={() => setEventsOpen(true)}
                title="Ngày quan trọng gia đình (Sinh nhật, Kỷ niệm, Đám giỗ)"
                className="relative w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center rounded-xl text-pink-600 hover:bg-pink-50 cursor-pointer"
              >
                <Cake className="w-4 h-4" />
                {upcomingEvents.length > 0 && (
                  <span
                    className={`absolute top-1 right-1 w-2 h-2 rounded-full ring-2 ring-white ${
                      upcomingEvents[0].info.status === 'today'
                        ? 'bg-pink-600 animate-pulse'
                        : 'bg-rose-400'
                    }`}
                  />
                )}
              </button>
              <button
                type="button"
                onClick={cycleTimeTheme}
                title={
                  timePref === 'auto'
                    ? `Đang tự động theo giờ (${activeTimeOfDay === 'night' ? 'Đêm' : activeTimeOfDay === 'sunset' ? 'Chiều' : 'Ngày'}) — Bấm để đổi`
                    : 'Bấm để đổi cảnh Sáng / Chiều / Đêm / Tự động'
                }
                className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center rounded-xl text-amber-500 hover:bg-amber-50 cursor-pointer"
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
                className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 cursor-pointer"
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
                  <button
                    type="button"
                    onClick={cycleSeasonTheme}
                    title={
                      seasonPref === 'auto'
                        ? 'Đang tự động theo tháng — Bấm để xem thử Xuân / Hạ / Thu / Đông'
                        : 'Đang xem thử mùa — Bấm để đổi mùa hoặc về Tự động'
                    }
                    className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 hover:bg-amber-200 text-amber-800 transition-colors cursor-pointer"
                  >
                    {seasonMeta.badge}
                  </button>
                  <button
                    type="button"
                    onClick={() => setWeatherOpen(true)}
                    title={
                      weather
                        ? `${weather.location_name}: ${Math.round(weather.temperature)}°C — ${weather.description} (Bấm để xem chi tiết & đổi khu vực)`
                        : 'Xem thời tiết thời gian thực'
                    }
                    className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200/80 transition-colors cursor-pointer"
                  >
                    <span>{getWeatherEmoji(weather?.condition, weather?.is_day ?? true)}</span>
                    <span>
                      {weather
                        ? `${Math.round(weather.temperature)}°C · ${
                            weatherLocation.mode === 'gps'
                              ? weatherLocation.shortName
                              : WEATHER_CITIES.find((c) => c.key === weather.location_key)
                                  ?.shortName ||
                                weatherLocation.shortName ||
                                weather.location_name
                          }`
                        : 'Thời tiết'}
                    </span>
                  </button>
                  <span className="text-sm font-extrabold text-slate-900">
                    Chi: {formatVND(totalSpent)}
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setGoalOpen(true)}
                    title="Xem & sửa Cây Tài Lộc mục tiêu gia đình"
                    className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 hover:underline cursor-pointer"
                  >
                    <PiggyBank className="w-3.5 h-3.5" /> {formatShortVND(totalSavings)}
                  </button>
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
            <Users className="w-3.5 h-3.5" /> Tất cả
          </button>
          <button
            type="button"
            onClick={() => setActiveMember('family')}
            className={`flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold shrink-0 shadow-sm border transition-all cursor-pointer ${
              activeMember === 'family'
                ? 'text-white border-transparent scale-105'
                : 'bg-teal-50/90 backdrop-blur-md text-teal-800 border-teal-200/80 hover:bg-teal-50'
            }`}
            style={activeMember === 'family' ? { backgroundColor: COMMON_MEMBER.color } : undefined}
          >
            <span>{COMMON_MEMBER.emoji}</span> Chi chung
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

        {/* Preview 3D Celebration Indicator Pill */}
        {!isInsideRoom && previewCelebration && (
          <div className="pointer-events-auto self-start flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-pink-50/95 backdrop-blur-md border border-pink-300 shadow-md text-xs">
            <span>
              {previewCelebration.theme === 'birthday'
                ? '🎂'
                : previewCelebration.theme === 'wedding'
                  ? '💍'
                  : '💕'}
            </span>
            <span className="font-bold text-pink-900">
              Đang xem thử hiệu ứng 3D: {previewCelebration.event.title}
            </span>
            <button
              type="button"
              onClick={() => setPreviewCelebration(null)}
              className="px-2 py-0.5 rounded-lg bg-pink-200/80 hover:bg-pink-300 text-pink-900 text-[10px] font-extrabold cursor-pointer"
            >
              Tắt
            </button>
          </div>
        )}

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

        {/* Early-Month Recurring Reminder Pill (days 1-5) */}
        {!isInsideRoom && !monthStartDismissed && monthStartMissing.length > 0 && (
          <div className="pointer-events-auto self-start flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-sky-50/95 backdrop-blur-md border border-sky-300 shadow-md text-xs">
            <Repeat className="w-3.5 h-3.5 text-sky-600 shrink-0" />
            <button
              type="button"
              onClick={() => setRecurringOpen(true)}
              className="font-bold text-sky-900 text-left hover:underline cursor-pointer"
            >
              Đầu tháng: còn {monthStartMissing.length} khoản cố định chưa ghi — chạm để ghi 1 lần
            </button>
            <button
              type="button"
              onClick={() => setMonthStartDismissed(true)}
              className="p-0.5 text-sky-600 hover:text-sky-900 cursor-pointer"
              title="Ẩn nhắc nhở"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Smart Maintenance Schedule Reminder Pill */}
        {!isInsideRoom && !maintReminderDismissed && dueMaintenanceItems.length > 0 && (
          <div
            className={`pointer-events-auto self-start flex items-center gap-2 px-3 py-1.5 rounded-2xl backdrop-blur-md border shadow-md text-xs ${
              dueMaintenanceItems[0].status === 'overdue'
                ? 'bg-rose-50/95 border-rose-300'
                : 'bg-orange-50/95 border-orange-300'
            }`}
          >
            <Wrench
              className={`w-3.5 h-3.5 shrink-0 ${
                dueMaintenanceItems[0].status === 'overdue' ? 'text-rose-600' : 'text-orange-600'
              }`}
            />
            <button
              type="button"
              onClick={() => setMaintenanceOpen(true)}
              className={`font-bold text-left hover:underline cursor-pointer ${
                dueMaintenanceItems[0].status === 'overdue' ? 'text-rose-900' : 'text-orange-900'
              }`}
            >
              {dueMaintenanceItems[0].daysLeft < 0
                ? `Quá hạn ${Math.abs(dueMaintenanceItems[0].daysLeft)} ngày: `
                : dueMaintenanceItems[0].daysLeft === 0
                  ? 'Hôm nay đến hạn: '
                  : `Còn ${dueMaintenanceItems[0].daysLeft} ngày: `}
              {dueMaintenanceItems[0].item.title} (
              {formatDateVN(dueMaintenanceItems[0].item.next_due_at)})
              {dueMaintenanceItems.length > 1 ? ` +${dueMaintenanceItems.length - 1} việc` : ''}
            </button>
            <button
              type="button"
              onClick={() => setMaintReminderDismissed(true)}
              className={`p-0.5 cursor-pointer ${
                dueMaintenanceItems[0].status === 'overdue'
                  ? 'text-rose-600 hover:text-rose-900'
                  : 'text-orange-600 hover:text-orange-900'
              }`}
              title="Ẩn nhắc nhở"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Smart Important Family Event Reminder Pill */}
        {!isInsideRoom && !eventReminderDismissed && upcomingEvents.length > 0 && (
          <div
            className={`pointer-events-auto self-start flex items-center gap-2 px-3 py-1.5 rounded-2xl backdrop-blur-md border shadow-md text-xs ${
              upcomingEvents[0].info.status === 'today'
                ? 'bg-pink-100/95 border-pink-400'
                : 'bg-pink-50/95 border-pink-300'
            }`}
          >
            <Cake className="w-3.5 h-3.5 text-pink-600 shrink-0" />
            <button
              type="button"
              onClick={() => setEventsOpen(true)}
              className="font-bold text-pink-950 text-left hover:underline cursor-pointer"
            >
              {upcomingEvents[0].info.daysLeft === 0
                ? 'Hôm nay 🎉: '
                : upcomingEvents[0].info.daysLeft === 1
                  ? 'Ngày mai: '
                  : `Còn ${upcomingEvents[0].info.daysLeft} ngày: `}
              {upcomingEvents[0].evt.title} ({upcomingEvents[0].info.solarLabel.slice(0, 5)})
              {upcomingEvents.length > 1 ? ` +${upcomingEvents.length - 1} sự kiện` : ''}
            </button>
            <button
              type="button"
              onClick={() => setEventReminderDismissed(true)}
              className="p-0.5 text-pink-600 hover:text-pink-900 cursor-pointer"
              title="Ẩn nhắc nhở"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Global Store Error Banner (e.g. closed-month lock or sync errors) */}
      {error && (
        <div className="pointer-events-none fixed top-4 inset-x-0 z-[70] flex justify-center px-4">
          <div className="pointer-events-auto max-w-md flex items-start gap-2.5 px-3.5 py-2.5 rounded-2xl bg-rose-600 text-white shadow-xl border border-rose-400/50 text-xs font-bold">
            <span className="leading-snug">🔒 {error}</span>
            <button
              type="button"
              onClick={clearError}
              aria-label="Đóng thông báo lỗi"
              className="p-0.5 rounded-lg text-rose-100 hover:text-white hover:bg-rose-500/50 shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* 1-Tap Quick Habit Toast with Undo */}
      {quickToast && (
        <div className="pointer-events-none fixed bottom-32 inset-x-0 z-40 flex justify-center px-4">
          <div className="pointer-events-auto flex items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-slate-900/92 text-white shadow-xl border border-slate-700 text-xs font-bold">
            <span>⚡ Đã ghi: {quickToast.label}</span>
            {quickToast.txId && (
              <button
                type="button"
                onClick={() => {
                  const idToUndo = quickToast.txId;
                  setQuickToast(null);
                  if (idToUndo) void deleteTransaction(idToUndo);
                }}
                className="px-2 py-1 rounded-lg bg-amber-400 text-slate-950 font-extrabold hover:bg-amber-300 cursor-pointer"
              >
                Hoàn tác
              </button>
            )}
          </div>
        </div>
      )}

      {/* 1-Tap Daily Habits Strip (only on main Island when drawer is closed) */}
      {!isInsideRoom && !selectedCategory && quickHabits.length > 0 && (
        <div className="pointer-events-none absolute bottom-[78px] inset-x-0 px-4 z-20 flex justify-end sm:justify-center">
          <div className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full py-1">
            <span className="inline-flex items-center gap-0.5 px-2 py-1 rounded-full bg-amber-100/95 text-amber-800 text-[10px] font-extrabold shrink-0 shadow-sm border border-amber-200">
              <Zap className="w-3 h-3" /> 1 chạm
            </span>
            {quickHabits.map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => void handleOneTapHabit(h)}
                title={`Ghi ngay: ${h.note} (${formatVND(h.amount)})`}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white/92 backdrop-blur-md hover:bg-amber-50 text-slate-800 border border-white/90 shadow-md text-[11px] font-bold shrink-0 active:scale-95 transition-all cursor-pointer"
              >
                <span>{h.emoji}</span>
                <span>{h.label}</span>
                <span className="text-[10px] font-extrabold text-amber-700">
                  {formatShortVND(h.amount)}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Bottom Controls (Clean on Mobile, Spacious on Desktop!) */}
      {!selectedCategory && (
        <div className="pointer-events-none absolute bottom-5 inset-x-0 px-4 flex items-end justify-between gap-2 z-20">
          {!isInsideRoom ? (
            <div className="pointer-events-auto flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShow3DBars((v) => !v)}
                className={`flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl shadow-md border text-xs font-extrabold transition-all cursor-pointer ${
                  show3DBars
                    ? 'bg-slate-900 text-white border-slate-700'
                    : 'bg-white/88 backdrop-blur-md text-slate-700 border-white/80 hover:bg-white'
                }`}
              >
                <BarChart3 className="w-4 h-4" />
                <span>{show3DBars ? 'Tắt cột 3D' : 'Cột 3D'}</span>
              </button>

              {/* Winie's Fairytale Forest & Personal Piggy Bank shortcuts (ONLY visible when Winie is active!) */}
              {activeMember === 'winie' && (
                <>
                  <button
                    type="button"
                    onClick={() => setWiniePiggyOpen(true)}
                    className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600 text-white shadow-md border border-pink-400 text-xs font-extrabold active:scale-95 transition-all cursor-pointer"
                  >
                    <PiggyBank className="w-4 h-4" />
                    <span>Heo Winie ({formatShortVND(winieSavings)})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setScreen('winie_forest')}
                    className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white shadow-md border border-emerald-400 text-xs font-extrabold active:scale-95 transition-all cursor-pointer"
                  >
                    <Trees className="w-4 h-4" />
                    <span>Rừng Winie</span>
                  </button>
                </>
              )}

              {/* Sổ Tết 🧧 shortcut (always accessible on island!) */}
              <button
                type="button"
                onClick={() => setTetOpen(true)}
                className="flex items-center gap-1.5 px-3 py-2.5 rounded-2xl bg-gradient-to-r from-red-600 to-amber-500 hover:from-red-700 hover:to-amber-600 text-white shadow-md border border-amber-300/60 text-xs font-extrabold active:scale-95 transition-all cursor-pointer"
                title="Mở Sổ chi tiêu & Ngân sách Tết"
              >
                <span>🧧</span>
                <span>Sổ Tết</span>
              </button>

              {/* Desktop-only convenience pills (hidden on <640px mobile to keep screen super clean!) */}
              <button
                type="button"
                onClick={() => setGoalOpen(true)}
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-emerald-50/95 backdrop-blur-md text-emerald-800 border border-emerald-200/80 shadow-md text-xs font-extrabold hover:bg-emerald-100 cursor-pointer"
                title="Mở Cây Tài Lộc mục tiêu gia đình"
              >
                <Sprout className="w-4 h-4 text-emerald-600" />
                <span>Mục tiêu {dreamPct}%</span>
              </button>
              <button
                type="button"
                onClick={() => void handleCapturePostcard()}
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-white/88 backdrop-blur-md text-sky-700 border border-white/80 shadow-md text-xs font-extrabold hover:bg-white cursor-pointer"
                title="Chụp Bưu Thiếp Đảo 3D gửi Zalo"
              >
                <Camera className="w-4 h-4" />
                <span>Bưu thiếp</span>
              </button>
            </div>
          ) : activeWorld === 'home' ? (
            <button
              type="button"
              onClick={() => setMealOpen(true)}
              className="pointer-events-auto flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-orange-50/95 backdrop-blur-md text-orange-800 border border-orange-200 shadow-md text-xs font-extrabold hover:bg-orange-100 active:scale-95 transition-all cursor-pointer"
            >
              <Dices className="w-4 h-4 text-orange-600" />
              <span>Hôm nay ăn gì?</span>
            </button>
          ) : (
            <div className="bg-white/85 backdrop-blur-md px-3.5 py-2 rounded-2xl shadow-md border border-white/80 text-xs font-semibold text-slate-700">
              👆 Chạm vào từng món đồ để xem & thêm
            </div>
          )}

          <div className="pointer-events-auto flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setVoiceAiOpen(true)}
              aria-label="Kể chi tiêu bằng AI"
              title="Kể chi tiêu cả ngày bằng AI (Gemini)"
              className="w-12 h-12 flex items-center justify-center rounded-full bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white shadow-xl shadow-orange-500/35 active:scale-95 transition-all cursor-pointer"
            >
              <Mic className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() =>
                openQuickAdd(isInsideRoom ? { zone: activeWorld } : undefined)
              }
              className="flex items-center gap-2 px-5 py-3.5 rounded-full bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-600 hover:to-indigo-700 text-white font-bold text-sm shadow-xl shadow-sky-500/35 active:scale-95 transition-all cursor-pointer"
            >
              <Plus className="w-5 h-5" /> Ghi mới
            </button>
          </div>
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
      {!quickAddOpen &&
        !voiceAiOpen &&
        !reportOpen &&
        !settingsOpen &&
        !maintenanceOpen &&
        !eventsOpen && <IosInstallBanner />}
      <QuickAddModal />
      <Suspense fallback={null}>
        {reportOpen && (
          <ReportModal
            open={reportOpen}
            initialTab={reportInitialTab}
            onClose={() => {
              setReportOpen(false);
              setReportInitialTab('overview');
            }}
            onCapturePostcard={() => void handleCapturePostcard()}
          />
        )}
        {recurringOpen && (
          <RecurringModal open={recurringOpen} onClose={() => setRecurringOpen(false)} />
        )}
        {maintenanceOpen && (
          <MaintenanceModal open={maintenanceOpen} onClose={() => setMaintenanceOpen(false)} />
        )}
        {eventsOpen && (
          <ImportantEventsModal
            open={eventsOpen}
            onClose={() => setEventsOpen(false)}
            onPreviewEvent={(evt: ImportantEvent) => {
              const theme = resolveCelebrationTheme(evt);
              if (!theme) return;
              const info = getImportantEventOccurrence(evt);
              setPreviewCelebration({
                event: evt,
                theme,
                milestoneYears: info.milestoneYears,
                isPreview: true,
              });
              setEventsOpen(false);
              if (activeWorld !== 'island') {
                enterWorld('island');
              }
            }}
            onLogExpense={(evt: ImportantEvent) => {
              const meta = IMPORTANT_EVENT_META[evt.category] ?? IMPORTANT_EVENT_META.other;
              setEventsOpen(false);
              openQuickAdd({
                zone: meta.defaultZone,
                category: meta.defaultExpenseCategory,
              });
            }}
          />
        )}
        {settingsOpen && (
          <FamilySettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
        )}
        {goalOpen && (
          <DreamGoalModal
            open={goalOpen}
            totalSavings={cumulativeSavings}
            onClose={() => setGoalOpen(false)}
          />
        )}
        {mealOpen && (
          <MealSpinnerModal
            open={mealOpen}
            onClose={() => setMealOpen(false)}
            onLogMeal={() => {
              setMealOpen(false);
              openQuickAdd({ zone: 'home', category: 'food' });
            }}
          />
        )}
        {voiceAiOpen && (
          <VoiceExpenseModal
            open={voiceAiOpen}
            onClose={() => setVoiceAiOpen(false)}
            onSaved={handleVoiceSaved}
          />
        )}
        {winiePiggyOpen && (
          <WiniePiggyBankModal open={winiePiggyOpen} onClose={() => setWiniePiggyOpen(false)} />
        )}
        {weatherOpen && (
          <WeatherModal open={weatherOpen} onClose={() => setWeatherOpen(false)} />
        )}
        {tetOpen && (
          <TetPlannerModal open={tetOpen} onClose={() => setTetOpen(false)} />
        )}
        {postcard && (
          <PostcardModal
            dataUrl={postcard.dataUrl}
            blob={postcard.blob}
            fileName={`dao-gia-dinh-${session.family_code}-T${selectedMonth + 1}-${selectedYear}.png`}
            onClose={() => setPostcard(null)}
          />
        )}
      </Suspense>
      <UndoToast />
    </div>
  );
}
