import { create } from 'zustand';
import {
  DEFAULT_FAMILY_EVENTS,
  FAMILY_MEMBERS,
  IMPORTANT_EVENT_META,
  MAINTENANCE_CATEGORY_META,
  WEATHER_CITIES,
  ZONES,
  addMonthsToDateStr,
  getClosedMonthErrorMessage,
  getPeriodKey,
  getTodayDateStr,
  isMonthClosed,
  type AssetItem,
  type DebtItem,
  type DreamGoal,
  type FamilySession,
  type GoldPriceQuote,
  type ImportantEvent,
  type MaintenanceItem,
  type MemberFilter,
  type MemberId,
  type MonthlyClosingRecord,
  type MonthlyClosingsMap,
  type PaymentMethod,
  type PersonMemberId,
  type RecurringTemplate,
  type RolloverTarget,
  type TetPlan,
  type TetPlansMap,
  type Transaction,
  type TransactionType,
  type WeatherCityKey,
  type WeatherData,
  type WeatherLocationConfig,
  type ZoneId,
} from '../types/finance';
import { ensureAnonymousAuth, getSupabase, isSupabaseConfigured } from '../lib/supabase';
import { loadSoundMuted, saveSoundMuted } from '../lib/soundEffects';
import {
  checkNeonCloud,
  fetchGoldPrices,
  fetchWeather,
  neonAddTransaction,
  neonCreateFamily,
  neonDeleteTransaction,
  neonFetchFamily,
  neonJoinFamily,
  neonUpdateFamily,
  neonUpdateTransaction,
} from '../lib/neonApi';
import type { RealtimeChannel } from '@supabase/supabase-js';

type AppScreen = 'gate' | 'select_member' | 'island' | 'winie_forest';

export const DEFAULT_MEMBER_NAMES: Record<MemberId, string> = {
  family: 'Cả nhà',
  chong: 'Chồng',
  vo: 'Vợ',
  winie: 'Winie',
  ngoai: 'Ngoại',
  noi: 'Nội',
};

const DEFAULT_RECURRING_TEMPLATES: RecurringTemplate[] = [
  {
    id: 'rec-inc-1',
    tx_type: 'income',
    member_id: 'chong',
    zone: 'income',
    category: 'salary',
    amount: 25_000_000,
    note: 'Lương tháng Chồng',
  },
  {
    id: 'rec-inc-2',
    tx_type: 'income',
    member_id: 'vo',
    zone: 'income',
    category: 'salary',
    amount: 18_000_000,
    note: 'Lương tháng Vợ',
  },
  {
    id: 'rec-exp-1',
    tx_type: 'expense',
    member_id: 'winie',
    zone: 'education',
    category: 'edu_winie',
    amount: 3_200_000,
    note: 'Học phí tháng của Winie',
    due_day: 5,
  },
  {
    id: 'rec-exp-2',
    tx_type: 'expense',
    member_id: 'chong',
    zone: 'car',
    category: 'car_other',
    amount: 1_200_000,
    note: 'Phí gửi xe ô tô tháng',
    due_day: 10,
  },
  {
    id: 'rec-exp-3',
    tx_type: 'expense',
    member_id: 'family',
    zone: 'home',
    category: 'utilities',
    amount: 1_450_000,
    note: 'Điện, Nước & Internet WiFi',
    due_day: 15,
  },
  {
    id: 'rec-exp-4',
    tx_type: 'expense',
    member_id: 'family',
    zone: 'home',
    category: 'debt',
    amount: 4_500_000,
    note: 'Trả góp ngân hàng / Hạn thẻ tín dụng',
    due_day: 20,
  },
];

export function isIncomeTransaction(tx: Transaction): boolean {
  return tx.tx_type === 'income' || tx.zone === 'income';
}

interface LocalFamilyRecord {
  id: string;
  family_code: string;
  family_name: string;
  pin: string;
  monthly_budget: number;
  transactions: Transaction[];
  recurringTemplates?: RecurringTemplate[];
  memberNames?: Record<MemberId, string>;
}

const LOCAL_FAMILIES_KEY = 'family_finance_3d_families_v3';
const ACTIVE_SESSION_KEY = 'family_finance_3d_session_v3';
const FAMILY_PREFS_PREFIX = 'family_finance_3d_prefs_';
const ECO_MODE_KEY = 'family_finance_3d_eco_mode_v1';
const DEVICE_MEMBER_KEY = 'family_finance_3d_device_member_v1';

function loadEcoMode(): boolean {
  try {
    return localStorage.getItem(ECO_MODE_KEY) === '1';
  } catch {
    return false;
  }
}

const VALID_PERSON_IDS: PersonMemberId[] = ['chong', 'vo', 'winie', 'ngoai', 'noi'];

function loadDeviceMember(): PersonMemberId | null {
  try {
    const val = localStorage.getItem(DEVICE_MEMBER_KEY) as PersonMemberId | null;
    return val && VALID_PERSON_IDS.includes(val) ? val : null;
  } catch {
    return null;
  }
}

function createSampleTransactions(familyId: string): Transaction[] {
  const now = Date.now();
  const day = 86_400_000;
  return [
    {
      id: 'tx-1',
      family_id: familyId,
      member_id: 'family',
      zone: 'home',
      category: 'food',
      amount: 420_000,
      note: 'Đi chợ nấu bữa tối & trái cây',
      spent_at: new Date(now - 1 * day).toISOString(),
    },
    {
      id: 'tx-1b',
      family_id: familyId,
      member_id: 'chong',
      zone: 'daily',
      category: 'daily_meals',
      amount: 85_000,
      note: 'Ăn sáng & Cà phê đi làm',
      spent_at: new Date(now - 1 * day).toISOString(),
    },
    {
      id: 'tx-1c',
      family_id: familyId,
      member_id: 'vo',
      zone: 'daily',
      category: 'daily_entertainment',
      amount: 240_000,
      note: 'Xem phim & trà sữa thư giãn',
      spent_at: new Date(now - 2 * day).toISOString(),
    },
    {
      id: 'tx-2',
      family_id: familyId,
      member_id: 'family',
      zone: 'home',
      category: 'savings',
      amount: 5_000_000,
      note: 'Bỏ quỹ tiết kiệm tháng này',
      spent_at: new Date(now - 2 * day).toISOString(),
    },
    {
      id: 'tx-3',
      family_id: familyId,
      member_id: 'family',
      zone: 'home',
      category: 'debt',
      amount: 4_500_000,
      note: 'Trả góp ngân hàng hàng tháng',
      spent_at: new Date(now - 3 * day).toISOString(),
    },
    {
      id: 'tx-4',
      family_id: familyId,
      member_id: 'chong',
      zone: 'car',
      category: 'car_fuel',
      amount: 950_000,
      note: 'Đổ đầy bình xăng A95 ô tô',
      spent_at: new Date(now - 2 * day).toISOString(),
    },
    {
      id: 'tx-5',
      family_id: familyId,
      member_id: 'chong',
      zone: 'car',
      category: 'car_other',
      amount: 1_200_000,
      note: 'Phí gửi xe ô tô tháng',
      spent_at: new Date(now - 5 * day).toISOString(),
    },
    {
      id: 'tx-6',
      family_id: familyId,
      member_id: 'vo',
      zone: 'motorbike',
      category: 'bike_fuel',
      amount: 90_000,
      note: 'Đổ xăng xe tay ga đi làm',
      spent_at: new Date(now - 1 * day).toISOString(),
    },
    {
      id: 'tx-7',
      family_id: familyId,
      member_id: 'noi',
      zone: 'motorbike',
      category: 'bike_maintenance',
      amount: 180_000,
      note: 'Thay nhớt & rửa xe máy',
      spent_at: new Date(now - 4 * day).toISOString(),
    },
    {
      id: 'tx-8',
      family_id: familyId,
      member_id: 'winie',
      zone: 'shopping',
      category: 'shop_winie',
      amount: 680_000,
      note: 'Mua sữa, sách tranh & đồ chơi cho Winie',
      spent_at: new Date(now - 1 * day).toISOString(),
    },
    {
      id: 'tx-9',
      family_id: familyId,
      member_id: 'vo',
      zone: 'shopping',
      category: 'shop_clothes',
      amount: 850_000,
      note: 'Mua đồ mặc nhà cho cả nhà',
      spent_at: new Date(now - 3 * day).toISOString(),
    },
    {
      id: 'tx-10',
      family_id: familyId,
      member_id: 'ngoai',
      zone: 'home',
      category: 'food',
      amount: 350_000,
      note: 'Ngoại mua yến & trái cây cho Winie',
      spent_at: new Date(now - 2 * day).toISOString(),
    },
    {
      id: 'tx-11',
      family_id: familyId,
      member_id: 'noi',
      zone: 'shopping',
      category: 'shop_gifts',
      amount: 500_000,
      note: 'Nội mua quà cho Winie',
      spent_at: new Date(now - 6 * day).toISOString(),
    },
    {
      id: 'tx-12',
      family_id: familyId,
      member_id: 'family',
      zone: 'home',
      category: 'utilities',
      amount: 1_450_000,
      note: 'Tiền điện, nước & Internet WiFi tháng này',
      spent_at: new Date(now - 2 * day).toISOString(),
    },
    {
      id: 'tx-13',
      family_id: familyId,
      member_id: 'winie',
      zone: 'education',
      category: 'edu_winie',
      amount: 3_200_000,
      note: 'Học phí & lớp tiếng Anh của Winie',
      spent_at: new Date(now - 4 * day).toISOString(),
    },
    {
      id: 'tx-14',
      family_id: familyId,
      member_id: 'chong',
      zone: 'education',
      category: 'edu_parents',
      amount: 890_000,
      note: 'Khóa học chuyên môn & sách kỹ năng',
      spent_at: new Date(now - 3 * day).toISOString(),
    },
    {
      id: 'tx-15',
      family_id: familyId,
      payment_method: 'credit_card',
      member_id: 'family',
      zone: 'daily',
      category: 'travel_dining',
      amount: 1_150_000,
      note: 'Cả nhà đi ăn nhà hàng & khu vui chơi cuối tuần',
      spent_at: new Date(now - 1 * day).toISOString(),
    },
    {
      id: 'tx-16',
      family_id: familyId,
      payment_method: 'credit_card',
      member_id: 'family',
      zone: 'travel',
      category: 'travel_hotel',
      amount: 2_800_000,
      note: 'Đặt phòng resort đi biển cuối tháng',
      spent_at: new Date(now - 5 * day).toISOString(),
    },
    {
      id: 'tx-inc-1',
      family_id: familyId,
      tx_type: 'income',
      member_id: 'chong',
      zone: 'income',
      category: 'salary',
      amount: 25_000_000,
      note: 'Lương tháng Chồng',
      spent_at: new Date(now - 6 * day).toISOString(),
    },
    {
      id: 'tx-inc-2',
      family_id: familyId,
      tx_type: 'income',
      member_id: 'vo',
      zone: 'income',
      category: 'salary',
      amount: 18_000_000,
      note: 'Lương tháng Vợ',
      spent_at: new Date(now - 6 * day).toISOString(),
    },
  ];
}

export const DEFAULT_DREAM_GOAL: DreamGoal = {
  title: 'Chuyến đi chơi cả nhà',
  target: 15_000_000,
};

export const DEFAULT_WINIE_GOAL: DreamGoal = {
  title: 'Quỹ tương lai của Winie',
  target: 20_000_000,
};

const WINIE_GOAL_PREFIX = 'family-finance-winie-goal-';

function loadWinieGoal(familyCode: string): DreamGoal {
  try {
    const raw = localStorage.getItem(`${WINIE_GOAL_PREFIX}${familyCode}`);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DreamGoal>;
      if (parsed.target && parsed.target > 0) {
        return {
          title: parsed.title?.trim() || DEFAULT_WINIE_GOAL.title,
          target: Math.round(parsed.target),
        };
      }
    }
  } catch {
    // ignore
  }
  return { ...DEFAULT_WINIE_GOAL };
}

function saveWinieGoal(familyCode: string, goal: DreamGoal) {
  try {
    localStorage.setItem(`${WINIE_GOAL_PREFIX}${familyCode}`, JSON.stringify(goal));
  } catch {
    // ignore
  }
}

function loadFamilyPrefs(familyCode: string): {
  recurringTemplates: RecurringTemplate[];
  memberNames: Record<MemberId, string>;
  dreamGoal: DreamGoal;
  winieGoal: DreamGoal;
  debtItems: DebtItem[];
  assetItems: AssetItem[];
  maintenanceItems: MaintenanceItem[];
  importantEvents: ImportantEvent[];
  monthlyClosings: MonthlyClosingsMap;
  tetPlans: TetPlansMap;
} {
  try {
    const raw = localStorage.getItem(`${FAMILY_PREFS_PREFIX}${familyCode}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        recurringTemplates: parsed.recurringTemplates ?? DEFAULT_RECURRING_TEMPLATES,
        memberNames: { ...DEFAULT_MEMBER_NAMES, ...(parsed.memberNames ?? {}) },
        dreamGoal:
          parsed.dreamGoal && parsed.dreamGoal.target > 0
            ? parsed.dreamGoal
            : { ...DEFAULT_DREAM_GOAL },
        winieGoal: loadWinieGoal(familyCode),
        debtItems: Array.isArray(parsed.debtItems) ? parsed.debtItems : [],
        assetItems: Array.isArray(parsed.assetItems) ? parsed.assetItems : [],
        maintenanceItems: Array.isArray(parsed.maintenanceItems) ? parsed.maintenanceItems : [],
        importantEvents:
          Array.isArray(parsed.importantEvents) && parsed.importantEvents.length > 0
            ? parsed.importantEvents
            : DEFAULT_FAMILY_EVENTS,
        monthlyClosings:
          parsed.monthlyClosings && typeof parsed.monthlyClosings === 'object'
            ? (parsed.monthlyClosings as MonthlyClosingsMap)
            : {},
        tetPlans:
          parsed.tetPlans && typeof parsed.tetPlans === 'object'
            ? (parsed.tetPlans as TetPlansMap)
            : {},
      };
    }
  } catch {
    // ignore
  }
  return {
    recurringTemplates: DEFAULT_RECURRING_TEMPLATES,
    memberNames: { ...DEFAULT_MEMBER_NAMES },
    dreamGoal: { ...DEFAULT_DREAM_GOAL },
    winieGoal: loadWinieGoal(familyCode),
    debtItems: [],
    assetItems: [],
    maintenanceItems: [],
    importantEvents: DEFAULT_FAMILY_EVENTS,
    monthlyClosings: {},
    tetPlans: {},
  };
}

function saveFamilyPrefs(
  familyCode: string,
  prefs: {
    recurringTemplates?: RecurringTemplate[];
    memberNames?: Record<MemberId, string>;
    dreamGoal?: DreamGoal;
    debtItems?: DebtItem[];
    assetItems?: AssetItem[];
    maintenanceItems?: MaintenanceItem[];
    importantEvents?: ImportantEvent[];
    monthlyClosings?: MonthlyClosingsMap;
    tetPlans?: TetPlansMap;
  }
) {
  let existing: Record<string, unknown> = {};
  try {
    const raw = localStorage.getItem(`${FAMILY_PREFS_PREFIX}${familyCode}`);
    if (raw) existing = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    // ignore
  }
  localStorage.setItem(
    `${FAMILY_PREFS_PREFIX}${familyCode}`,
    JSON.stringify({ ...existing, ...prefs })
  );
}

function loadLocalFamilies(): Record<string, LocalFamilyRecord> {
  try {
    const raw = localStorage.getItem(LOCAL_FAMILIES_KEY);
    if (raw) {
      return JSON.parse(raw) as Record<string, LocalFamilyRecord>;
    }
  } catch {
    // ignore corrupted storage
  }
  const demoId = 'local-nha-winie';
  const initial: Record<string, LocalFamilyRecord> = {
    'NHA-WINIE': {
      id: demoId,
      family_code: 'NHA-WINIE',
      family_name: 'Gia đình Winie',
      pin: '1234',
      monthly_budget: 25_000_000,
      transactions: createSampleTransactions(demoId),
    },
  };
  localStorage.setItem(LOCAL_FAMILIES_KEY, JSON.stringify(initial));
  return initial;
}

function saveLocalFamilies(map: Record<string, LocalFamilyRecord>) {
  localStorage.setItem(LOCAL_FAMILIES_KEY, JSON.stringify(map));
}

function loadSavedSession(): FamilySession | null {
  try {
    const raw = localStorage.getItem(ACTIVE_SESSION_KEY);
    return raw ? (JSON.parse(raw) as FamilySession) : null;
  } catch {
    return null;
  }
}

let realtimeChannel: RealtimeChannel | null = null;

export type PeriodMode = 'month' | 'year';

export function filterTransactionsByPeriod(
  transactions: Transaction[],
  periodMode: PeriodMode,
  year: number,
  month: number
): Transaction[] {
  return transactions.filter((t) => {
    const d = new Date(t.spent_at);
    if (d.getFullYear() !== year) return false;
    if (periodMode === 'month' && d.getMonth() !== month) return false;
    return true;
  });
}

interface FinanceStore {
  session: FamilySession | null;
  cloudMode: 'neon' | 'supabase' | 'local';
  inviteRequired: boolean;
  screen: AppScreen;
  activeMember: MemberFilter;
  deviceMember: PersonMemberId | null;
  activeWorld: 'island' | ZoneId;
  selectedCategory: string | null;
  periodMode: PeriodMode;
  selectedYear: number;
  selectedMonth: number;
  showIncome: boolean;
  ecoMode: boolean;
  soundMuted: boolean;
  dreamGoal: DreamGoal;
  winieGoal: DreamGoal;
  debtItems: DebtItem[];
  assetItems: AssetItem[];
  maintenanceItems: MaintenanceItem[];
  importantEvents: ImportantEvent[];
  monthlyClosings: MonthlyClosingsMap;
  tetPlans: TetPlansMap;
  goldPrices: Record<string, GoldPriceQuote>;
  goldPricesUpdatedAt: string | null;
  goldPricesLoading: boolean;
  goldPricesError: string | null;
  weather: WeatherData | null;
  weatherCity: WeatherCityKey;
  weatherLocation: WeatherLocationConfig;
  weatherLoading: boolean;
  weatherGpsLoading: boolean;
  weatherError: string | null;
  recurringTemplates: RecurringTemplate[];
  memberNames: Record<MemberId, string>;
  quickAddOpen: boolean;
  quickAddPreset: {
    tx_type?: TransactionType;
    zone?: ZoneId;
    category?: string;
    autoVoice?: boolean;
    tet_year?: number | null;
  } | null;
  editingTransaction: Transaction | null;
  lastDeleted: Transaction | null;
  lastBurst: { id: number; zone: ZoneId; isSavings: boolean; color: string } | null;
  transactions: Transaction[];
  loading: boolean;
  error: string | null;

  hydrate: () => Promise<void>;
  syncNow: () => Promise<void>;
  joinFamily: (code: string, pin: string) => Promise<void>;
  createFamily: (
    code: string,
    name: string,
    pin: string,
    budget?: number,
    inviteCode?: string
  ) => Promise<void>;
  leaveFamily: () => void;

  setScreen: (screen: AppScreen) => void;
  setActiveMember: (member: MemberFilter) => void;
  setDeviceMember: (member: PersonMemberId | null) => void;
  enterWorld: (world: 'island' | ZoneId) => void;
  setSelectedCategory: (category: string | null) => void;
  togglePeriodMode: () => void;
  stepPeriod: (delta: -1 | 1) => void;
  toggleShowIncome: () => void;
  setEcoMode: (enabled: boolean) => void;
  setSoundMuted: (muted: boolean) => void;
  updateDreamGoal: (goal: DreamGoal) => void;
  updateWinieGoal: (goal: DreamGoal) => void;
  addDebtItem: (item: Omit<DebtItem, 'id'>) => void;
  deleteDebtItem: (id: string) => void;
  payDebtItem: (id: string, amount: number, note?: string) => Promise<void>;
  addAssetItem: (item: Omit<AssetItem, 'id'>) => void;
  updateAssetItem: (id: string, patch: Partial<Omit<AssetItem, 'id'>>) => void;
  updateAssetItemAmount: (id: string, amount: number) => void;
  deleteAssetItem: (id: string) => void;
  addMaintenanceItem: (item: Omit<MaintenanceItem, 'id'>) => void;
  updateMaintenanceItem: (id: string, patch: Partial<Omit<MaintenanceItem, 'id'>>) => void;
  deleteMaintenanceItem: (id: string) => void;
  completeMaintenanceItem: (
    id: string,
    opts: {
      doneAt?: string;
      actualCost?: number;
      odometerKm?: number;
      note?: string;
      logExpense: boolean;
      memberId?: MemberId;
      paymentMethod?: PaymentMethod;
    }
  ) => Promise<void>;
  addImportantEvent: (event: Omit<ImportantEvent, 'id'>) => void;
  updateImportantEvent: (id: string, patch: Partial<Omit<ImportantEvent, 'id'>>) => void;
  deleteImportantEvent: (id: string) => void;
  settleCreditCardStatement: (year: number, month0: number, settledAmount: number) => void;
  unsettleCreditCardStatement: (year: number, month0: number) => void;
  closeMonthBooks: (opts: {
    year: number;
    month0: number;
    rolloverTarget: RolloverTarget;
    rolloverAmount?: number;
    settleCreditCard?: boolean;
    creditCardAmount?: number;
    note?: string;
  }) => Promise<void>;
  reopenMonthBooks: (year: number, month0: number) => Promise<void>;
  upsertTetPlan: (year: number, plan: TetPlan) => void;
  loadGoldPrices: (forceSync?: boolean) => Promise<void>;
  loadWeather: (forceSync?: boolean, locationOverride?: WeatherLocationConfig) => Promise<void>;
  setWeatherCity: (city: WeatherCityKey) => void;
  detectGpsWeatherLocation: () => Promise<void>;
  openQuickAdd: (preset?: {
    tx_type?: TransactionType;
    zone?: ZoneId;
    category?: string;
    autoVoice?: boolean;
    tet_year?: number | null;
  }) => void;
  openEditTransaction: (tx: Transaction) => void;
  closeQuickAdd: () => void;
  clearError: () => void;

  updateFamilySettings: (settings: {
    family_name?: string;
    monthly_budget?: number;
    memberNames?: Record<MemberId, string>;
  }) => void;
  addRecurringTemplate: (tpl: Omit<RecurringTemplate, 'id'>) => void;
  deleteRecurringTemplate: (id: string) => void;
  applyRecurringTemplates: (ids: string[]) => Promise<number>;

  addTransaction: (input: {
    tx_type?: TransactionType;
    payment_method?: PaymentMethod;
    member_id: MemberId;
    zone: ZoneId | 'income';
    category: string;
    amount: number;
    note: string;
    tet_year?: number | null;
    spent_at?: string;
  }) => Promise<Transaction | null>;
  updateTransaction: (
    id: string,
    input: {
      tx_type?: TransactionType;
      payment_method?: PaymentMethod;
      member_id: MemberId;
      zone: ZoneId | 'income';
      category: string;
      amount: number;
      note: string;
      tet_year?: number | null;
      spent_at?: string;
    }
  ) => Promise<boolean>;
  deleteTransaction: (id: string) => Promise<boolean>;
  undoDelete: () => Promise<void>;
  dismissUndo: () => void;
}

const GOLD_PRICE_CACHE_KEY = 'ff3d_gold_prices_v1';

function loadCachedGoldPrices(): {
  prices: Record<string, GoldPriceQuote>;
  updatedAt: string | null;
} {
  try {
    const raw = localStorage.getItem(GOLD_PRICE_CACHE_KEY);
    if (!raw) return { prices: {}, updatedAt: null };
    const parsed = JSON.parse(raw) as {
      prices?: Record<string, GoldPriceQuote>;
      updatedAt?: string | null;
    };
    return {
      prices: parsed.prices && typeof parsed.prices === 'object' ? parsed.prices : {},
      updatedAt: parsed.updatedAt ?? null,
    };
  } catch {
    return { prices: {}, updatedAt: null };
  }
}

function saveCachedGoldPrices(prices: Record<string, GoldPriceQuote>, updatedAt: string | null) {
  try {
    localStorage.setItem(GOLD_PRICE_CACHE_KEY, JSON.stringify({ prices, updatedAt }));
  } catch {
    // ignore quota errors
  }
}

const WEATHER_CACHE_KEY = 'ff3d_weather_cache_v1';
const WEATHER_CITY_KEY = 'ff3d_weather_city_v1';
const WEATHER_LOCATION_KEY = 'ff3d_weather_location_v1';

function presetCityToLocation(cityKey: WeatherCityKey): WeatherLocationConfig {
  const found = WEATHER_CITIES.find((c) => c.key === cityKey) || WEATHER_CITIES[0];
  return {
    mode: 'preset',
    key: found.key,
    name: found.name,
    shortName: found.shortName,
    latitude: found.latitude,
    longitude: found.longitude,
  };
}

function loadSavedWeatherLocation(): WeatherLocationConfig {
  try {
    const rawLoc = localStorage.getItem(WEATHER_LOCATION_KEY);
    if (rawLoc) {
      const parsed = JSON.parse(rawLoc) as Partial<WeatherLocationConfig>;
      if (
        (parsed.mode === 'preset' || parsed.mode === 'gps') &&
        typeof parsed.key === 'string' &&
        typeof parsed.name === 'string' &&
        typeof parsed.latitude === 'number' &&
        typeof parsed.longitude === 'number'
      ) {
        return {
          mode: parsed.mode,
          key: parsed.key,
          name: parsed.name,
          shortName: parsed.shortName || parsed.name.split(',')[0].trim(),
          latitude: parsed.latitude,
          longitude: parsed.longitude,
        };
      }
    }
    const rawCity = localStorage.getItem(WEATHER_CITY_KEY);
    if (
      rawCity === 'hcm' ||
      rawCity === 'hanoi' ||
      rawCity === 'danang' ||
      rawCity === 'cantho' ||
      rawCity === 'haiphong' ||
      rawCity === 'dalat' ||
      rawCity === 'nhatrang' ||
      rawCity === 'hue'
    ) {
      return presetCityToLocation(rawCity);
    }
  } catch {
    // ignore
  }
  return presetCityToLocation('hcm');
}

function saveWeatherLocationLocal(loc: WeatherLocationConfig) {
  try {
    localStorage.setItem(WEATHER_LOCATION_KEY, JSON.stringify(loc));
    if (loc.mode === 'preset') {
      localStorage.setItem(WEATHER_CITY_KEY, loc.key);
    }
  } catch {
    // ignore quota errors
  }
}

function loadCachedWeather(): WeatherData | null {
  try {
    const raw = localStorage.getItem(WEATHER_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WeatherData;
    return parsed && typeof parsed.temperature === 'number' ? parsed : null;
  } catch {
    return null;
  }
}

function saveCachedWeather(weather: WeatherData) {
  try {
    localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(weather));
  } catch {
    // ignore quota errors
  }
}

const initialGoldCache = loadCachedGoldPrices();
const initialWeatherLocation = loadSavedWeatherLocation();
const initialWeatherCity: WeatherCityKey =
  initialWeatherLocation.mode === 'preset'
    ? (initialWeatherLocation.key as WeatherCityKey)
    : 'hcm';
const initialWeatherCache = loadCachedWeather();
const initialNow = new Date();

export const useFinanceStore = create<FinanceStore>((set, get) => ({
  session: null,
  cloudMode: isSupabaseConfigured ? 'supabase' : 'local',
  inviteRequired: false,
  screen: 'gate',
  activeMember: 'all',
  deviceMember: loadDeviceMember(),
  activeWorld: 'island',
  selectedCategory: null,
  periodMode: 'month',
  selectedYear: initialNow.getFullYear(),
  selectedMonth: initialNow.getMonth(),
  showIncome: false, // Always hidden as *** by default for office privacy!
  ecoMode: loadEcoMode(),
  soundMuted: loadSoundMuted(),
  dreamGoal: { ...DEFAULT_DREAM_GOAL },
  winieGoal: { ...DEFAULT_WINIE_GOAL },
  debtItems: [],
  assetItems: [],
  maintenanceItems: [],
  importantEvents: DEFAULT_FAMILY_EVENTS,
  monthlyClosings: {},
  tetPlans: {},
  goldPrices: initialGoldCache.prices,
  goldPricesUpdatedAt: initialGoldCache.updatedAt,
  goldPricesLoading: false,
  goldPricesError: null,
  weather: initialWeatherCache,
  weatherCity: initialWeatherCity,
  weatherLocation: initialWeatherLocation,
  weatherLoading: false,
  weatherGpsLoading: false,
  weatherError: null,
  recurringTemplates: DEFAULT_RECURRING_TEMPLATES,
  memberNames: { ...DEFAULT_MEMBER_NAMES },
  quickAddOpen: false,
  quickAddPreset: null,
  editingTransaction: null,
  lastDeleted: null,
  lastBurst: null,
  transactions: [],
  loading: false,
  error: null,

  clearError: () => set({ error: null }),

  hydrate: async () => {
    void get().loadGoldPrices(false);
    void get().loadWeather(false);
    const health = await checkNeonCloud();
    const neonReady = health.cloud;
    const detectedCloud: 'neon' | 'supabase' | 'local' = neonReady
      ? 'neon'
      : isSupabaseConfigured
        ? 'supabase'
        : 'local';
    set({ cloudMode: detectedCloud, inviteRequired: health.inviteRequired });

    const saved = loadSavedSession();
    if (!saved) {
      loadLocalFamilies(); // ensure demo family exists
      return;
    }

    if (saved.mode === 'neon' && neonReady && saved.token) {
      set({ loading: true, error: null });
      try {
        const res = await neonFetchFamily(saved.token);
        const syncedSession: FamilySession = {
          id: res.family.id,
          family_code: res.family.family_code,
          family_name: res.family.family_name,
          monthly_budget: res.family.monthly_budget,
          mode: 'neon',
          token: saved.token,
        };
        localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(syncedSession));
        if (!Array.isArray(res.family.important_events) || res.family.important_events.length === 0) {
          void neonUpdateFamily(saved.token, { important_events: DEFAULT_FAMILY_EVENTS }).catch(
            () => {}
          );
        }
        const devMember = get().deviceMember;
        set({
          session: syncedSession,
          transactions: res.transactions,
          memberNames: { ...DEFAULT_MEMBER_NAMES, ...(res.family.member_names ?? {}) },
          recurringTemplates:
            res.family.recurring_templates && res.family.recurring_templates.length > 0
              ? res.family.recurring_templates
              : DEFAULT_RECURRING_TEMPLATES,
          dreamGoal:
            res.family.dream_goal && res.family.dream_goal.target > 0
              ? res.family.dream_goal
              : { ...DEFAULT_DREAM_GOAL },
          debtItems: Array.isArray(res.family.debt_items) ? res.family.debt_items : [],
          assetItems: Array.isArray(res.family.asset_items) ? res.family.asset_items : [],
          maintenanceItems: Array.isArray(res.family.maintenance_items)
            ? res.family.maintenance_items
            : [],
          importantEvents:
            Array.isArray(res.family.important_events) && res.family.important_events.length > 0
              ? res.family.important_events
              : DEFAULT_FAMILY_EVENTS,
          monthlyClosings:
            res.family.monthly_closings && typeof res.family.monthly_closings === 'object'
              ? res.family.monthly_closings
              : loadFamilyPrefs(syncedSession.family_code).monthlyClosings,
          tetPlans:
            res.family.tet_plans && typeof res.family.tet_plans === 'object'
              ? res.family.tet_plans
              : loadFamilyPrefs(syncedSession.family_code).tetPlans,
          winieGoal: loadWinieGoal(syncedSession.family_code),
          ...(res.family.weather_location
            ? {
                weatherLocation: res.family.weather_location,
                weatherCity:
                  res.family.weather_location.mode === 'preset'
                    ? (res.family.weather_location.key as WeatherCityKey)
                    : get().weatherCity,
              }
            : {}),
          showIncome: false,
          activeMember: devMember ?? 'all',
          screen: devMember ? 'island' : 'select_member',
          loading: false,
        });
        if (res.family.weather_location) {
          saveWeatherLocationLocal(res.family.weather_location);
          if (res.family.weather_location.key !== get().weather?.location_key) {
            void get().loadWeather(false, res.family.weather_location);
          }
        }
      } catch {
        localStorage.removeItem(ACTIVE_SESSION_KEY);
        set({ session: null, screen: 'gate', loading: false });
      }
      return;
    }

    if (saved.mode === 'supabase' && isSupabaseConfigured) {
      set({ loading: true, error: null });
      try {
        const supabase = await getSupabase();
        if (!supabase) throw new Error('Supabase chưa sẵn sàng.');
        await ensureAnonymousAuth();
        const { data, error } = await supabase
          .from('transactions')
          .select('*')
          .eq('family_id', saved.id)
          .order('spent_at', { ascending: false });
        if (error) throw error;

        const devMember = get().deviceMember;
        const prefs = loadFamilyPrefs(saved.family_code);
        set({
          session: saved,
          transactions: (data ?? []) as Transaction[],
          recurringTemplates: prefs.recurringTemplates,
          memberNames: prefs.memberNames,
          dreamGoal: prefs.dreamGoal,
          winieGoal: prefs.winieGoal,
          debtItems: prefs.debtItems,
          assetItems: prefs.assetItems,
          maintenanceItems: prefs.maintenanceItems,
          importantEvents: prefs.importantEvents,
          monthlyClosings: prefs.monthlyClosings,
          tetPlans: prefs.tetPlans,
          activeMember: devMember ?? 'all',
          screen: devMember ? 'island' : 'select_member',
          loading: false,
        });

        // Subscribe to real-time updates for this family only
        if (realtimeChannel) {
          supabase.removeChannel(realtimeChannel);
        }
        realtimeChannel = supabase
          .channel(`family-tx-${saved.id}`)
          .on(
            'postgres_changes',
            {
              event: '*',
              schema: 'public',
              table: 'transactions',
              filter: `family_id=eq.${saved.id}`,
            },
            async () => {
              const { data: fresh } = await supabase
                .from('transactions')
                .select('*')
                .eq('family_id', saved.id)
                .order('spent_at', { ascending: false });
              if (fresh) set({ transactions: fresh as Transaction[] });
            }
          )
          .subscribe();
      } catch {
        localStorage.removeItem(ACTIVE_SESSION_KEY);
        set({ session: null, screen: 'gate', loading: false });
      }
      return;
    }

    // Local mode restore
    const families = loadLocalFamilies();
    const record = families[saved.family_code];
    if (record) {
      const prefs = loadFamilyPrefs(saved.family_code);
      const devMember = get().deviceMember;
      set({
        session: {
          ...saved,
          family_name: record.family_name,
          monthly_budget: record.monthly_budget,
        },
        transactions: record.transactions,
        recurringTemplates: prefs.recurringTemplates,
        memberNames: prefs.memberNames,
        dreamGoal: prefs.dreamGoal,
        winieGoal: prefs.winieGoal,
        debtItems: prefs.debtItems,
        assetItems: prefs.assetItems,
        maintenanceItems: prefs.maintenanceItems,
        importantEvents: prefs.importantEvents,
        monthlyClosings: prefs.monthlyClosings,
        tetPlans: prefs.tetPlans,
        showIncome: false,
        activeMember: devMember ?? 'all',
        screen: devMember ? 'island' : 'select_member',
      });
    } else {
      localStorage.removeItem(ACTIVE_SESSION_KEY);
    }
  },

  syncNow: async () => {
    const { session, weather } = get();
    const weatherAgeMs = weather?.updated_at
      ? Date.now() - new Date(weather.updated_at).getTime()
      : Infinity;
    if (weatherAgeMs > 25 * 60 * 1000) {
      void get().loadWeather(false);
    }
    if (!session || session.mode !== 'neon' || !session.token) return;
    try {
      const res = await neonFetchFamily(session.token);
      set({
        session: {
          ...session,
          family_name: res.family.family_name,
          monthly_budget: res.family.monthly_budget,
        },
        transactions: res.transactions,
        memberNames: { ...DEFAULT_MEMBER_NAMES, ...(res.family.member_names ?? {}) },
        recurringTemplates:
          res.family.recurring_templates && res.family.recurring_templates.length > 0
            ? res.family.recurring_templates
            : get().recurringTemplates,
        debtItems: Array.isArray(res.family.debt_items) ? res.family.debt_items : get().debtItems,
        assetItems: Array.isArray(res.family.asset_items) ? res.family.asset_items : get().assetItems,
        maintenanceItems: Array.isArray(res.family.maintenance_items)
          ? res.family.maintenance_items
          : get().maintenanceItems,
        importantEvents:
          Array.isArray(res.family.important_events) && res.family.important_events.length > 0
            ? res.family.important_events
            : get().importantEvents,
        monthlyClosings:
          res.family.monthly_closings && typeof res.family.monthly_closings === 'object'
            ? res.family.monthly_closings
            : get().monthlyClosings,
        tetPlans:
          res.family.tet_plans && typeof res.family.tet_plans === 'object'
            ? res.family.tet_plans
            : get().tetPlans,
        ...(res.family.weather_location
          ? {
              weatherLocation: res.family.weather_location,
              weatherCity:
                res.family.weather_location.mode === 'preset'
                  ? (res.family.weather_location.key as WeatherCityKey)
                  : get().weatherCity,
            }
          : {}),
      });
      if (res.family.weather_location) {
        saveWeatherLocationLocal(res.family.weather_location);
        if (res.family.weather_location.key !== get().weather?.location_key) {
          void get().loadWeather(false, res.family.weather_location);
        }
      }
    } catch {
      // silent background sync failure (e.g. offline)
    }
  },

  joinFamily: async (rawCode: string, rawPin: string) => {
    const code = rawCode.trim().toUpperCase();
    const pin = rawPin.trim();
    if (code.length < 4 || pin.length < 4) {
      set({ error: 'Vui lòng nhập Mã gia đình (≥4 ký tự) và Mã PIN (≥4 số).' });
      return;
    }

    set({ loading: true, error: null });

    if (get().cloudMode === 'neon') {
      try {
        const res = await neonJoinFamily(code, pin);
        const session: FamilySession = {
          id: res.family.id,
          family_code: res.family.family_code,
          family_name: res.family.family_name,
          monthly_budget: res.family.monthly_budget,
          mode: 'neon',
          token: res.token,
        };
        localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(session));
        set({
          session,
          transactions: res.transactions,
          memberNames: { ...DEFAULT_MEMBER_NAMES, ...(res.family.member_names ?? {}) },
          recurringTemplates:
            res.family.recurring_templates && res.family.recurring_templates.length > 0
              ? res.family.recurring_templates
              : DEFAULT_RECURRING_TEMPLATES,
          dreamGoal:
            res.family.dream_goal && res.family.dream_goal.target > 0
              ? res.family.dream_goal
              : { ...DEFAULT_DREAM_GOAL },
          debtItems: Array.isArray(res.family.debt_items) ? res.family.debt_items : [],
          assetItems: Array.isArray(res.family.asset_items) ? res.family.asset_items : [],
          maintenanceItems: Array.isArray(res.family.maintenance_items)
            ? res.family.maintenance_items
            : [],
          importantEvents:
            Array.isArray(res.family.important_events) && res.family.important_events.length > 0
              ? res.family.important_events
              : DEFAULT_FAMILY_EVENTS,
          monthlyClosings:
            res.family.monthly_closings && typeof res.family.monthly_closings === 'object'
              ? res.family.monthly_closings
              : {},
          tetPlans:
            res.family.tet_plans && typeof res.family.tet_plans === 'object'
              ? res.family.tet_plans
              : {},
          winieGoal: loadWinieGoal(session.family_code),
          ...(res.family.weather_location
            ? {
                weatherLocation: res.family.weather_location,
                weatherCity:
                  res.family.weather_location.mode === 'preset'
                    ? (res.family.weather_location.key as WeatherCityKey)
                    : get().weatherCity,
              }
            : {}),
          showIncome: false,
          screen: 'select_member',
          activeMember: 'all',
          activeWorld: 'island',
          selectedCategory: null,
          loading: false,
        });
        if (res.family.weather_location) {
          saveWeatherLocationLocal(res.family.weather_location);
          void get().loadWeather(false, res.family.weather_location);
        }
        return;
      } catch (err) {
        set({
          loading: false,
          error: err instanceof Error ? err.message : 'Không thể vào gia đình.',
        });
        return;
      }
    }

    if (isSupabaseConfigured) {
      try {
        const supabase = await getSupabase();
        if (!supabase) throw new Error('Supabase chưa sẵn sàng.');
        await ensureAnonymousAuth();
        const { data, error } = await supabase.rpc('join_family', {
          p_code: code,
          p_pin: pin,
        });
        if (error) throw new Error(error.message);

        const session: FamilySession = {
          id: data.id,
          family_code: data.family_code,
          family_name: data.family_name,
          monthly_budget: Number(data.monthly_budget) || 25_000_000,
          mode: 'supabase',
        };
        localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(session));
        await get().hydrate();
        set({ loading: false });
        return;
      } catch (err) {
        set({
          loading: false,
          error: err instanceof Error ? err.message : 'Không thể tham gia gia đình.',
        });
        return;
      }
    }

    // Local multi-family verification
    const families = loadLocalFamilies();
    const record = families[code];
    if (!record) {
      set({
        loading: false,
        error: `Không tìm thấy mã "${code}". Thử mã demo NHA-WINIE (PIN: 1234) hoặc tạo gia đình mới!`,
      });
      return;
    }
    if (record.pin !== pin) {
      set({ loading: false, error: 'Mã PIN không chính xác. Vui lòng thử lại!' });
      return;
    }

    const session: FamilySession = {
      id: record.id,
      family_code: record.family_code,
      family_name: record.family_name,
      monthly_budget: record.monthly_budget,
      mode: 'local',
    };
    localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(session));
    const prefs = loadFamilyPrefs(session.family_code);
    set({
      session,
      transactions: record.transactions,
      recurringTemplates: prefs.recurringTemplates,
      memberNames: prefs.memberNames,
      dreamGoal: prefs.dreamGoal,
      winieGoal: prefs.winieGoal,
      debtItems: prefs.debtItems,
      assetItems: prefs.assetItems,
      maintenanceItems: prefs.maintenanceItems,
      importantEvents: prefs.importantEvents,
      monthlyClosings: prefs.monthlyClosings,
      tetPlans: prefs.tetPlans,
      showIncome: false,
      screen: 'select_member',
      activeMember: 'all',
      activeWorld: 'island',
      selectedCategory: null,
      loading: false,
    });
  },

  createFamily: async (
    rawCode: string,
    rawName: string,
    rawPin: string,
    budget = 25_000_000,
    inviteCode?: string
  ) => {
    const code = rawCode.trim().toUpperCase().replace(/\s+/g, '-');
    const name = rawName.trim() || `Gia đình ${code}`;
    const pin = rawPin.trim();
    if (code.length < 4 || pin.length < 4) {
      set({ error: 'Mã gia đình và Mã PIN cần ít nhất 4 ký tự.' });
      return;
    }

    set({ loading: true, error: null });

    if (get().cloudMode === 'neon') {
      try {
        const res = await neonCreateFamily({
          code,
          name,
          pin,
          invite_code: inviteCode?.trim(),
          budget,
          member_names: { ...DEFAULT_MEMBER_NAMES },
          recurring_templates: DEFAULT_RECURRING_TEMPLATES,
        });
        const session: FamilySession = {
          id: res.family.id,
          family_code: res.family.family_code,
          family_name: res.family.family_name,
          monthly_budget: res.family.monthly_budget,
          mode: 'neon',
          token: res.token,
        };
        localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(session));
        set({
          session,
          transactions: [],
          memberNames: { ...DEFAULT_MEMBER_NAMES },
          recurringTemplates: DEFAULT_RECURRING_TEMPLATES,
          showIncome: false,
          screen: 'select_member',
          activeMember: 'all',
          activeWorld: 'island',
          selectedCategory: null,
          loading: false,
        });
        return;
      } catch (err) {
        set({
          loading: false,
          error: err instanceof Error ? err.message : 'Không thể tạo mã gia đình mới.',
        });
        return;
      }
    }

    if (isSupabaseConfigured) {
      try {
        const supabase = await getSupabase();
        if (!supabase) throw new Error('Supabase chưa sẵn sàng.');
        await ensureAnonymousAuth();
        const { data, error } = await supabase.rpc('create_family', {
          p_code: code,
          p_name: name,
          p_pin: pin,
          p_budget: budget,
        });
        if (error) throw new Error(error.message);

        const session: FamilySession = {
          id: data.id,
          family_code: data.family_code,
          family_name: data.family_name,
          monthly_budget: Number(data.monthly_budget) || budget,
          mode: 'supabase',
        };
        localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(session));
        await get().hydrate();
        set({ loading: false });
        return;
      } catch (err) {
        set({
          loading: false,
          error: err instanceof Error ? err.message : 'Mã gia đình đã tồn tại hoặc lỗi máy chủ.',
        });
        return;
      }
    }

    // Local multi-family creation
    const families = loadLocalFamilies();
    if (families[code]) {
      set({ loading: false, error: `Mã gia đình "${code}" đã tồn tại. Hãy chọn mã khác!` });
      return;
    }

    const id = `local-${Date.now()}`;
    const newRecord: LocalFamilyRecord = {
      id,
      family_code: code,
      family_name: name,
      pin,
      monthly_budget: budget,
      transactions: [],
    };
    families[code] = newRecord;
    saveLocalFamilies(families);

    const session: FamilySession = {
      id,
      family_code: code,
      family_name: name,
      monthly_budget: budget,
      mode: 'local',
    };
    localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(session));
    set({
      session,
      transactions: [],
      screen: 'select_member',
      activeMember: 'all',
      activeWorld: 'island',
      selectedCategory: null,
      loading: false,
    });
  },

  leaveFamily: () => {
    if (realtimeChannel) {
      void getSupabase().then((sb) => {
        if (sb && realtimeChannel) {
          sb.removeChannel(realtimeChannel);
          realtimeChannel = null;
        }
      });
    }
    localStorage.removeItem(ACTIVE_SESSION_KEY);
    set({
      session: null,
      screen: 'gate',
      transactions: [],
      activeMember: 'all',
      activeWorld: 'island',
      selectedCategory: null,
      quickAddOpen: false,
      error: null,
    });
  },

  setScreen: (screen) => set({ screen, activeWorld: 'island', selectedCategory: null }),
  setActiveMember: (activeMember) => set({ activeMember }),
  setDeviceMember: (member) => {
    try {
      if (member) localStorage.setItem(DEVICE_MEMBER_KEY, member);
      else localStorage.removeItem(DEVICE_MEMBER_KEY);
    } catch {
      // ignore storage errors
    }
    set((state) => ({
      deviceMember: member,
      activeMember: member ?? state.activeMember,
    }));
  },
  enterWorld: (activeWorld) => set({ activeWorld, selectedCategory: null }),
  setSelectedCategory: (selectedCategory) => set({ selectedCategory }),
  togglePeriodMode: () =>
    set((s) => ({ periodMode: s.periodMode === 'month' ? 'year' : 'month' })),
  stepPeriod: (delta) =>
    set((s) => {
      if (s.periodMode === 'year') {
        return { selectedYear: s.selectedYear + delta };
      }
      const next = new Date(s.selectedYear, s.selectedMonth + delta, 1);
      return { selectedYear: next.getFullYear(), selectedMonth: next.getMonth() };
    }),
  toggleShowIncome: () => set((s) => ({ showIncome: !s.showIncome })),
  setEcoMode: (enabled) => {
    try {
      localStorage.setItem(ECO_MODE_KEY, enabled ? '1' : '0');
    } catch {
      // ignore
    }
    set({ ecoMode: enabled });
  },
  setSoundMuted: (muted) => {
    saveSoundMuted(muted);
    set({ soundMuted: muted });
  },
  updateDreamGoal: (goal) => {
    const { session, recurringTemplates, memberNames, debtItems } = get();
    const cleanGoal: DreamGoal = {
      title: goal.title.trim() || DEFAULT_DREAM_GOAL.title,
      target: goal.target > 0 ? Math.round(goal.target) : DEFAULT_DREAM_GOAL.target,
    };
    if (session) {
      saveFamilyPrefs(session.family_code, {
        recurringTemplates,
        memberNames,
        dreamGoal: cleanGoal,
        debtItems,
      });
      if (session.mode === 'neon' && session.token) {
        void neonUpdateFamily(session.token, { dream_goal: cleanGoal }).catch(() => {});
      }
    }
    set({ dreamGoal: cleanGoal });
  },
  updateWinieGoal: (goal) => {
    const { session } = get();
    const cleanGoal: DreamGoal = {
      title: goal.title.trim() || DEFAULT_WINIE_GOAL.title,
      target: goal.target > 0 ? Math.round(goal.target) : DEFAULT_WINIE_GOAL.target,
    };
    if (session) {
      saveWinieGoal(session.family_code, cleanGoal);
    }
    set({ winieGoal: cleanGoal });
  },
  addDebtItem: (item) => {
    const { session, recurringTemplates, memberNames, dreamGoal, debtItems, assetItems } = get();
    const nextItem: DebtItem = {
      id: `debt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: item.type ?? 'bank_loan',
      title: item.title.trim() || 'Khoản nợ / Trả góp',
      original_amount: Math.max(0, Math.round(item.original_amount)),
      paid_amount: Math.max(0, Math.round(item.paid_amount)),
      monthly_payment:
        item.monthly_payment && item.monthly_payment > 0
          ? Math.round(item.monthly_payment)
          : undefined,
      due_day: item.due_day,
    };
    const nextDebts = [nextItem, ...debtItems];
    if (session) {
      saveFamilyPrefs(session.family_code, {
        recurringTemplates,
        memberNames,
        dreamGoal,
        debtItems: nextDebts,
        assetItems,
      });
      if (session.mode === 'neon' && session.token) {
        void neonUpdateFamily(session.token, { debt_items: nextDebts }).catch(() => {});
      }
    }
    set({ debtItems: nextDebts });
  },
  deleteDebtItem: (id) => {
    const { session, recurringTemplates, memberNames, dreamGoal, debtItems, assetItems } = get();
    const nextDebts = debtItems.filter((d) => d.id !== id);
    if (session) {
      saveFamilyPrefs(session.family_code, {
        recurringTemplates,
        memberNames,
        dreamGoal,
        debtItems: nextDebts,
        assetItems,
      });
      if (session.mode === 'neon' && session.token) {
        void neonUpdateFamily(session.token, { debt_items: nextDebts }).catch(() => {});
      }
    }
    set({ debtItems: nextDebts });
  },
  payDebtItem: async (id, amount, customNote) => {
    const cleanAmt = Math.round(amount);
    if (cleanAmt <= 0) return;
    const {
      session,
      recurringTemplates,
      memberNames,
      dreamGoal,
      debtItems,
      assetItems,
      addTransaction,
    } = get();
    const target = debtItems.find((d) => d.id === id);
    if (!target) return;

    const nextDebts = debtItems.map((d) =>
      d.id === id
        ? { ...d, paid_amount: Math.min(d.original_amount, d.paid_amount + cleanAmt) }
        : d
    );
    if (session) {
      saveFamilyPrefs(session.family_code, {
        recurringTemplates,
        memberNames,
        dreamGoal,
        debtItems: nextDebts,
        assetItems,
      });
      if (session.mode === 'neon' && session.token) {
        void neonUpdateFamily(session.token, { debt_items: nextDebts }).catch(() => {});
      }
    }
    set({ debtItems: nextDebts });

    // Also record the monthly cashflow transaction in zone 'home' / category 'debt'
    await addTransaction({
      tx_type: 'expense',
      payment_method: 'cash',
      member_id: 'family',
      zone: 'home',
      category: 'debt',
      amount: cleanAmt,
      note: customNote?.trim() || `Trả nợ: ${target.title}`,
    });
  },
  addAssetItem: (item) => {
    const { session, recurringTemplates, memberNames, dreamGoal, debtItems, assetItems } = get();
    const nextItem: AssetItem = {
      id: `asset-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: item.type,
      title: item.title.trim() || 'Tài sản tích lũy',
      amount: Math.max(0, Math.round(item.amount)),
      note: item.note?.trim() || undefined,
      ...(item.type === 'gold' && item.gold_type && item.gold_quantity && item.gold_quantity > 0
        ? {
            gold_type: item.gold_type,
            gold_quantity: Number(item.gold_quantity),
            gold_unit: item.gold_unit || 'chi',
          }
        : {}),
    };
    const nextAssets = [nextItem, ...assetItems];
    if (session) {
      saveFamilyPrefs(session.family_code, {
        recurringTemplates,
        memberNames,
        dreamGoal,
        debtItems,
        assetItems: nextAssets,
      });
      if (session.mode === 'neon' && session.token) {
        void neonUpdateFamily(session.token, { asset_items: nextAssets }).catch(() => {});
      }
    }
    set({ assetItems: nextAssets });
  },
  updateAssetItem: (id, patch) => {
    const { session, recurringTemplates, memberNames, dreamGoal, debtItems, assetItems } = get();
    const nextAssets = assetItems.map((a) => {
      if (a.id !== id) return a;
      const nextType = patch.type ?? a.type;
      const merged: AssetItem = {
        ...a,
        ...patch,
        type: nextType,
        title: (patch.title ?? a.title).trim() || a.title,
        amount:
          patch.amount !== undefined ? Math.max(0, Math.round(patch.amount)) : a.amount,
      };
      if (nextType !== 'gold') {
        delete merged.gold_type;
        delete merged.gold_quantity;
        delete merged.gold_unit;
      }
      return merged;
    });
    if (session) {
      saveFamilyPrefs(session.family_code, {
        recurringTemplates,
        memberNames,
        dreamGoal,
        debtItems,
        assetItems: nextAssets,
      });
      if (session.mode === 'neon' && session.token) {
        void neonUpdateFamily(session.token, { asset_items: nextAssets }).catch(() => {});
      }
    }
    set({ assetItems: nextAssets });
  },
  updateAssetItemAmount: (id, amount) => {
    get().updateAssetItem(id, { amount });
  },
  deleteAssetItem: (id) => {
    const { session, recurringTemplates, memberNames, dreamGoal, debtItems, assetItems } = get();
    const nextAssets = assetItems.filter((a) => a.id !== id);
    if (session) {
      saveFamilyPrefs(session.family_code, {
        recurringTemplates,
        memberNames,
        dreamGoal,
        debtItems,
        assetItems: nextAssets,
      });
      if (session.mode === 'neon' && session.token) {
        void neonUpdateFamily(session.token, { asset_items: nextAssets }).catch(() => {});
      }
    }
    set({ assetItems: nextAssets });
  },
  addMaintenanceItem: (item) => {
    const { session, maintenanceItems } = get();
    const meta = MAINTENANCE_CATEGORY_META[item.category] ?? MAINTENANCE_CATEGORY_META.other;
    const intervalMonths = Math.max(1, Math.round(item.interval_months || meta.defaultIntervalMonths));
    const lastDoneAt = item.last_done_at || getTodayDateStr();
    const nextDueAt = item.next_due_at || addMonthsToDateStr(lastDoneAt, intervalMonths);
    const nextItem: MaintenanceItem = {
      id: `maint-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: item.title.trim() || 'Bảo dưỡng định kỳ',
      category: item.category,
      interval_months: intervalMonths,
      last_done_at: lastDoneAt,
      next_due_at: nextDueAt,
      remind_before_days: Math.max(1, Math.round(item.remind_before_days || 7)),
      estimated_cost:
        item.estimated_cost && item.estimated_cost > 0
          ? Math.round(item.estimated_cost)
          : undefined,
      odometer_km:
        item.odometer_km && item.odometer_km > 0 ? Math.round(item.odometer_km) : undefined,
      interval_km:
        item.interval_km && item.interval_km > 0 ? Math.round(item.interval_km) : undefined,
      member_id: item.member_id || 'family',
      zone: item.zone || meta.defaultZone,
      expense_category: item.expense_category || meta.defaultExpenseCategory,
      note: item.note?.trim() || undefined,
      history: Array.isArray(item.history) ? item.history : [],
    };
    const nextList = [nextItem, ...maintenanceItems];
    if (session) {
      saveFamilyPrefs(session.family_code, { maintenanceItems: nextList });
      if (session.mode === 'neon' && session.token) {
        void neonUpdateFamily(session.token, { maintenance_items: nextList }).catch(() => {});
      }
    }
    set({ maintenanceItems: nextList });
  },
  updateMaintenanceItem: (id, patch) => {
    const { session, maintenanceItems } = get();
    const nextList = maintenanceItems.map((m) => {
      if (m.id !== id) return m;
      const nextCategory = patch.category ?? m.category;
      const meta = MAINTENANCE_CATEGORY_META[nextCategory] ?? MAINTENANCE_CATEGORY_META.other;
      const nextInterval =
        patch.interval_months !== undefined
          ? Math.max(1, Math.round(patch.interval_months))
          : m.interval_months;
      const nextLastDone = patch.last_done_at ?? m.last_done_at;
      const nextDue = patch.next_due_at ?? m.next_due_at;
      return {
        ...m,
        ...patch,
        category: nextCategory,
        title: (patch.title ?? m.title).trim() || m.title,
        interval_months: nextInterval,
        last_done_at: nextLastDone,
        next_due_at: nextDue,
        remind_before_days: Math.max(
          1,
          Math.round(patch.remind_before_days ?? m.remind_before_days ?? 7)
        ),
        zone: patch.zone ?? (patch.category ? meta.defaultZone : m.zone),
        expense_category:
          patch.expense_category ??
          (patch.category ? meta.defaultExpenseCategory : m.expense_category),
      };
    });
    if (session) {
      saveFamilyPrefs(session.family_code, { maintenanceItems: nextList });
      if (session.mode === 'neon' && session.token) {
        void neonUpdateFamily(session.token, { maintenance_items: nextList }).catch(() => {});
      }
    }
    set({ maintenanceItems: nextList });
  },
  deleteMaintenanceItem: (id) => {
    const { session, maintenanceItems } = get();
    const nextList = maintenanceItems.filter((m) => m.id !== id);
    if (session) {
      saveFamilyPrefs(session.family_code, { maintenanceItems: nextList });
      if (session.mode === 'neon' && session.token) {
        void neonUpdateFamily(session.token, { maintenance_items: nextList }).catch(() => {});
      }
    }
    set({ maintenanceItems: nextList });
  },
  completeMaintenanceItem: async (id, opts) => {
    const { session, maintenanceItems, addTransaction } = get();
    const target = maintenanceItems.find((m) => m.id === id);
    if (!target) return;

    const doneAt = opts.doneAt || getTodayDateStr();
    const cleanCost =
      opts.actualCost && opts.actualCost > 0 ? Math.round(opts.actualCost) : undefined;
    const cleanKm =
      opts.odometerKm && opts.odometerKm > 0 ? Math.round(opts.odometerKm) : undefined;
    const cleanNote = opts.note?.trim() || undefined;
    const nextDueAt = addMonthsToDateStr(doneAt, target.interval_months);

    const logEntry = {
      done_at: doneAt,
      ...(cleanCost ? { amount: cleanCost } : {}),
      ...(cleanKm ? { odometer_km: cleanKm } : {}),
      ...(cleanNote ? { note: cleanNote } : {}),
    };

    const nextList = maintenanceItems.map((m) => {
      if (m.id !== id) return m;
      const prevHistory = Array.isArray(m.history) ? m.history : [];
      return {
        ...m,
        last_done_at: doneAt,
        next_due_at: nextDueAt,
        odometer_km: cleanKm ?? m.odometer_km,
        estimated_cost: cleanCost ?? m.estimated_cost,
        history: [logEntry, ...prevHistory].slice(0, 12),
      };
    });

    if (session) {
      saveFamilyPrefs(session.family_code, { maintenanceItems: nextList });
      if (session.mode === 'neon' && session.token) {
        void neonUpdateFamily(session.token, { maintenance_items: nextList }).catch(() => {});
      }
    }
    set({ maintenanceItems: nextList });

    if (opts.logExpense && cleanCost && cleanCost > 0) {
      const meta = MAINTENANCE_CATEGORY_META[target.category] ?? MAINTENANCE_CATEGORY_META.other;
      const kmSuffix = cleanKm ? ` (${cleanKm.toLocaleString('vi-VN')} km)` : '';
      const noteSuffix = cleanNote ? ` - ${cleanNote}` : '';
      await addTransaction({
        tx_type: 'expense',
        payment_method: opts.paymentMethod ?? 'cash',
        member_id: opts.memberId ?? target.member_id ?? 'family',
        zone: target.zone || meta.defaultZone,
        category: target.expense_category || meta.defaultExpenseCategory,
        amount: cleanCost,
        note: `${target.title}${kmSuffix}${noteSuffix}`,
        spent_at: new Date(`${doneAt}T12:00:00`).toISOString(),
      });
    }
  },
  addImportantEvent: (evt) => {
    const { session, importantEvents } = get();
    const meta = IMPORTANT_EVENT_META[evt.category] ?? IMPORTANT_EVENT_META.other;
    const nextEvt: ImportantEvent = {
      id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: evt.title.trim() || 'Sự kiện gia đình',
      category: evt.category,
      calendar: evt.calendar || meta.defaultCalendar,
      day: Math.max(1, Math.min(31, Math.round(evt.day || 1))),
      month: Math.max(1, Math.min(12, Math.round(evt.month || 1))),
      start_year:
        evt.start_year && evt.start_year > 1900 ? Math.round(evt.start_year) : undefined,
      repeat_yearly: evt.repeat_yearly !== false,
      remind_before_days: Math.max(1, Math.round(evt.remind_before_days || meta.defaultRemindDays)),
      estimated_budget:
        evt.estimated_budget && evt.estimated_budget > 0
          ? Math.round(evt.estimated_budget)
          : undefined,
      note: evt.note?.trim() || undefined,
    };
    const nextList = [nextEvt, ...importantEvents];
    if (session) {
      saveFamilyPrefs(session.family_code, { importantEvents: nextList });
      if (session.mode === 'neon' && session.token) {
        void neonUpdateFamily(session.token, { important_events: nextList }).catch(() => {});
      }
    }
    set({ importantEvents: nextList });
  },
  updateImportantEvent: (id, patch) => {
    const { session, importantEvents } = get();
    const nextList = importantEvents.map((e) => {
      if (e.id !== id) return e;
      return {
        ...e,
        ...patch,
        title: (patch.title ?? e.title).trim() || e.title,
        day:
          patch.day !== undefined ? Math.max(1, Math.min(31, Math.round(patch.day))) : e.day,
        month:
          patch.month !== undefined
            ? Math.max(1, Math.min(12, Math.round(patch.month)))
            : e.month,
        remind_before_days: Math.max(
          1,
          Math.round(patch.remind_before_days ?? e.remind_before_days ?? 7)
        ),
      };
    });
    if (session) {
      saveFamilyPrefs(session.family_code, { importantEvents: nextList });
      if (session.mode === 'neon' && session.token) {
        void neonUpdateFamily(session.token, { important_events: nextList }).catch(() => {});
      }
    }
    set({ importantEvents: nextList });
  },
  deleteImportantEvent: (id) => {
    const { session, importantEvents } = get();
    const nextList = importantEvents.filter((e) => e.id !== id);
    if (session) {
      saveFamilyPrefs(session.family_code, { importantEvents: nextList });
      if (session.mode === 'neon' && session.token) {
        void neonUpdateFamily(session.token, { important_events: nextList }).catch(() => {});
      }
    }
    set({ importantEvents: nextList });
  },
  loadGoldPrices: async (forceSync = false) => {
    set({ goldPricesLoading: true, goldPricesError: null });
    try {
      const res = await fetchGoldPrices(forceSync);
      const map: Record<string, GoldPriceQuote> = {};
      for (const quote of res.prices || []) {
        if (quote.type_code) {
          map[quote.type_code] = quote;
        }
      }
      if (Object.keys(map).length > 0) {
        const updatedAt = res.updated_at || res.prices[0]?.updated_at || new Date().toISOString();
        saveCachedGoldPrices(map, updatedAt);
        set({
          goldPrices: map,
          goldPricesUpdatedAt: updatedAt,
          goldPricesLoading: false,
          goldPricesError: res.warning || null,
        });
      } else {
        set({
          goldPricesLoading: false,
          goldPricesError: res.warning || 'Chưa có dữ liệu giá vàng.',
        });
      }
    } catch (err) {
      set({
        goldPricesLoading: false,
        goldPricesError:
          err instanceof Error ? err.message : 'Không tải được giá vàng hôm nay.',
      });
    }
  },
  loadWeather: async (forceSync = false, locationOverride) => {
    const loc = locationOverride || get().weatherLocation;
    set({ weatherLoading: true, weatherError: null });
    try {
      const res = await fetchWeather(loc, forceSync);
      if (res.weather) {
        saveCachedWeather(res.weather);
        const resolvedLoc: WeatherLocationConfig =
          loc.mode === 'gps'
            ? {
                ...loc,
                key: res.weather.location_key,
                name: res.weather.location_name || loc.name,
                shortName: (res.weather.location_name || loc.shortName).split(',')[0].trim(),
                latitude: res.weather.latitude,
                longitude: res.weather.longitude,
              }
            : loc;
        saveWeatherLocationLocal(resolvedLoc);
        set({
          weather: res.weather,
          weatherLocation: resolvedLoc,
          weatherCity:
            resolvedLoc.mode === 'preset'
              ? (resolvedLoc.key as WeatherCityKey)
              : get().weatherCity,
          weatherLoading: false,
          weatherError: res.warning || null,
        });
      } else {
        set({
          weatherLoading: false,
          weatherError: res.warning || 'Chưa có dữ liệu thời tiết.',
        });
      }
    } catch (err) {
      set({
        weatherLoading: false,
        weatherError:
          err instanceof Error ? err.message : 'Không tải được thời tiết lúc này.',
      });
    }
  },
  setWeatherCity: (city) => {
    const nextLoc = presetCityToLocation(city);
    saveWeatherLocationLocal(nextLoc);
    set({ weatherCity: city, weatherLocation: nextLoc, weatherError: null });
    const { session } = get();
    if (session?.mode === 'neon' && session.token) {
      void neonUpdateFamily(session.token, { weather_location: nextLoc }).catch(() => {});
    }
    void get().loadWeather(false, nextLoc);
  },
  detectGpsWeatherLocation: async () => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      set({ weatherError: 'Trình duyệt không hỗ trợ định vị GPS.' });
      return;
    }
    set({ weatherGpsLoading: true, weatherError: null });
    try {
      const coords = await new Promise<GeolocationCoordinates>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(
          (pos) => resolve(pos.coords),
          (err) => {
            if (err.code === err.PERMISSION_DENIED) {
              reject(new Error('Bạn đã từ chối quyền vị trí. Hãy cho phép GPS trong cài đặt trình duyệt.'));
            } else if (err.code === err.TIMEOUT) {
              reject(new Error('Hết thời gian lấy tín hiệu GPS. Vui lòng thử lại.'));
            } else {
              reject(new Error('Không lấy được vị trí GPS hiện tại.'));
            }
          },
          { enableHighAccuracy: false, timeout: 10000, maximumAge: 5 * 60 * 1000 }
        );
      });

      const roundedLat = Math.round(coords.latitude * 100) / 100;
      const roundedLon = Math.round(coords.longitude * 100) / 100;
      const tempLoc: WeatherLocationConfig = {
        mode: 'gps',
        key: `gps:${roundedLat.toFixed(2)},${roundedLon.toFixed(2)}`,
        name: '',
        shortName: 'Vị trí hiện tại',
        latitude: roundedLat,
        longitude: roundedLon,
      };

      const res = await fetchWeather(tempLoc, true);
      if (res.weather) {
        const finalLoc: WeatherLocationConfig = {
          mode: 'gps',
          key: res.weather.location_key,
          name: res.weather.location_name,
          shortName: res.weather.location_name.split(',')[0].trim() || 'Vị trí hiện tại',
          latitude: res.weather.latitude,
          longitude: res.weather.longitude,
        };
        saveWeatherLocationLocal(finalLoc);
        saveCachedWeather(res.weather);
        set({
          weather: res.weather,
          weatherLocation: finalLoc,
          weatherGpsLoading: false,
          weatherLoading: false,
          weatherError: res.warning || null,
        });
        const { session } = get();
        if (session?.mode === 'neon' && session.token) {
          void neonUpdateFamily(session.token, { weather_location: finalLoc }).catch(() => {});
        }
      } else {
        set({
          weatherGpsLoading: false,
          weatherError: 'Không lấy được dữ liệu thời tiết cho vị trí GPS.',
        });
      }
    } catch (err) {
      set({
        weatherGpsLoading: false,
        weatherError:
          err instanceof Error ? err.message : 'Không lấy được vị trí GPS lúc này.',
      });
    }
  },
  openQuickAdd: (preset) =>
    set({ quickAddOpen: true, quickAddPreset: preset ?? null, editingTransaction: null }),
  openEditTransaction: (tx) =>
    set({ quickAddOpen: true, quickAddPreset: null, editingTransaction: tx }),
  closeQuickAdd: () =>
    set({ quickAddOpen: false, quickAddPreset: null, editingTransaction: null }),

  updateFamilySettings: ({ family_name, monthly_budget, memberNames }) => {
    const { session, recurringTemplates, memberNames: currentNames } = get();
    if (!session) return;
    const nextSession: FamilySession = {
      ...session,
      family_name: family_name?.trim() || session.family_name,
      monthly_budget:
        monthly_budget && monthly_budget > 0 ? monthly_budget : session.monthly_budget,
    };
    const nextNames = memberNames ? { ...currentNames, ...memberNames } : currentNames;

    localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(nextSession));
    saveFamilyPrefs(session.family_code, { recurringTemplates, memberNames: nextNames });

    if (session.mode === 'neon' && session.token) {
      void neonUpdateFamily(session.token, {
        family_name: nextSession.family_name,
        monthly_budget: nextSession.monthly_budget,
        member_names: nextNames,
      }).catch(() => {});
    }

    if (session.mode === 'local') {
      const families = loadLocalFamilies();
      if (families[session.family_code]) {
        families[session.family_code].family_name = nextSession.family_name;
        families[session.family_code].monthly_budget = nextSession.monthly_budget;
        saveLocalFamilies(families);
      }
    }
    set({ session: nextSession, memberNames: nextNames });
  },

  addRecurringTemplate: (tpl) => {
    const { session, recurringTemplates, memberNames } = get();
    if (!session) return;
    const next: RecurringTemplate[] = [
      ...recurringTemplates,
      { ...tpl, id: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 5)}` },
    ];
    saveFamilyPrefs(session.family_code, { recurringTemplates: next, memberNames });
    if (session.mode === 'neon' && session.token) {
      void neonUpdateFamily(session.token, { recurring_templates: next }).catch(() => {});
    }
    set({ recurringTemplates: next });
  },

  deleteRecurringTemplate: (id) => {
    const { session, recurringTemplates, memberNames } = get();
    if (!session) return;
    const next = recurringTemplates.filter((t) => t.id !== id);
    saveFamilyPrefs(session.family_code, { recurringTemplates: next, memberNames });
    if (session.mode === 'neon' && session.token) {
      void neonUpdateFamily(session.token, { recurring_templates: next }).catch(() => {});
    }
    set({ recurringTemplates: next });
  },

  applyRecurringTemplates: async (ids) => {
    const { recurringTemplates, selectedYear, selectedMonth, addTransaction } = get();
    const chosen = recurringTemplates.filter((t) => ids.includes(t.id));
    if (chosen.length === 0) return 0;

    // Log into the currently viewed month (day 1 or today if current month)
    const now = new Date();
    const isCurrentMonth =
      now.getFullYear() === selectedYear && now.getMonth() === selectedMonth;
    const targetDate = isCurrentMonth
      ? now.toISOString()
      : new Date(selectedYear, selectedMonth, 1, 12, 0, 0).toISOString();

    let createdCount = 0;
    for (const tpl of chosen) {
      const created = await addTransaction({
        tx_type: tpl.tx_type,
        payment_method: tpl.payment_method ?? 'cash',
        member_id: tpl.member_id,
        zone: tpl.zone,
        category: tpl.category,
        amount: tpl.amount,
        note: tpl.note,
        spent_at: targetDate,
      });
      if (!created) break;
      createdCount += 1;
    }
    return createdCount;
  },

  settleCreditCardStatement: (year, month0, settledAmount) => {
    const { session, monthlyClosings } = get();
    const key = getPeriodKey(year, month0);
    const cleanAmt = Math.max(0, Math.round(settledAmount));
    if (cleanAmt <= 0) return;

    const existing = monthlyClosings[key];
    const nextRecord: MonthlyClosingRecord = {
      ...existing,
      period_key: key,
      credit_card_settled_at: new Date().toISOString(),
      credit_card_settled_amount: cleanAmt,
    };
    const nextMap: MonthlyClosingsMap = {
      ...monthlyClosings,
      [key]: nextRecord,
    };
    if (session) {
      saveFamilyPrefs(session.family_code, { monthlyClosings: nextMap });
      if (session.mode === 'neon' && session.token) {
        void neonUpdateFamily(session.token, { monthly_closings: nextMap }).catch(() => {});
      }
    }
    set({ monthlyClosings: nextMap });
  },

  unsettleCreditCardStatement: (year, month0) => {
    const { session, monthlyClosings } = get();
    const key = getPeriodKey(year, month0);
    const existing = monthlyClosings[key];
    if (!existing) return;

    const nextMap: MonthlyClosingsMap = { ...monthlyClosings };
    const updated: MonthlyClosingRecord = { ...existing };
    delete updated.credit_card_settled_at;
    delete updated.credit_card_settled_amount;

    if (!updated.closed_at) {
      delete nextMap[key];
    } else {
      nextMap[key] = updated;
    }

    if (session) {
      saveFamilyPrefs(session.family_code, { monthlyClosings: nextMap });
      if (session.mode === 'neon' && session.token) {
        void neonUpdateFamily(session.token, { monthly_closings: nextMap }).catch(() => {});
      }
    }
    set({ monthlyClosings: nextMap });
  },

  closeMonthBooks: async ({
    year,
    month0,
    rolloverTarget,
    rolloverAmount = 0,
    settleCreditCard = false,
    creditCardAmount = 0,
    note,
  }) => {
    const key = getPeriodKey(year, month0);
    const cleanRollover =
      rolloverTarget !== 'none' && rolloverAmount > 0 ? Math.round(rolloverAmount) : 0;

    let rolloverTxId: string | undefined;
    if (cleanRollover > 0) {
      const now = new Date();
      const isCurrentMonth = now.getFullYear() === year && now.getMonth() === month0;
      const targetDateIso = isCurrentMonth
        ? now.toISOString()
        : new Date(year, month0 + 1, 0, 12, 0, 0).toISOString();
      const memberId: MemberId = rolloverTarget === 'winie_piggy' ? 'winie' : 'family';
      const defaultNote =
        rolloverTarget === 'winie_piggy'
          ? `Thưởng heo đất Winie chốt sổ T${month0 + 1}/${year}`
          : `Kết chuyển tiền dư chốt sổ T${month0 + 1}/${year}`;

      await get().addTransaction({
        tx_type: 'expense',
        payment_method: 'cash',
        member_id: memberId,
        zone: 'home',
        category: 'savings',
        amount: cleanRollover,
        note: note?.trim() || defaultNote,
        spent_at: targetDateIso,
      });
      rolloverTxId = get().transactions[0]?.id;
    }

    const { session, monthlyClosings } = get();
    const existing = monthlyClosings[key];
    const nowIso = new Date().toISOString();
    const cleanCc = Math.max(0, Math.round(creditCardAmount));

    const nextRecord: MonthlyClosingRecord = {
      ...existing,
      period_key: key,
      closed_at: nowIso,
      rollover_target: cleanRollover > 0 ? rolloverTarget : 'none',
      rollover_amount: cleanRollover,
      ...(rolloverTxId ? { rollover_tx_id: rolloverTxId } : {}),
      ...(settleCreditCard && cleanCc > 0
        ? {
            credit_card_settled_at: nowIso,
            credit_card_settled_amount: cleanCc,
          }
        : {}),
      ...(note?.trim() ? { note: note.trim() } : {}),
    };

    const nextMap: MonthlyClosingsMap = {
      ...monthlyClosings,
      [key]: nextRecord,
    };

    if (session) {
      saveFamilyPrefs(session.family_code, { monthlyClosings: nextMap });
      if (session.mode === 'neon' && session.token) {
        void neonUpdateFamily(session.token, { monthly_closings: nextMap }).catch(() => {});
      }
    }
    set({ monthlyClosings: nextMap });
  },

  reopenMonthBooks: async (year, month0) => {
    const { session, monthlyClosings, transactions } = get();
    const key = getPeriodKey(year, month0);
    const existing = monthlyClosings[key];
    if (!existing) return;

    const rolloverTxId = existing.rollover_tx_id;
    const nextMap: MonthlyClosingsMap = { ...monthlyClosings };
    const updated: MonthlyClosingRecord = { ...existing };
    delete updated.closed_at;
    delete updated.rollover_amount;
    delete updated.rollover_target;
    delete updated.rollover_tx_id;

    if (!updated.credit_card_settled_at) {
      delete nextMap[key];
    } else {
      nextMap[key] = updated;
    }

    if (session) {
      saveFamilyPrefs(session.family_code, { monthlyClosings: nextMap });
      if (session.mode === 'neon' && session.token) {
        try {
          await neonUpdateFamily(session.token, { monthly_closings: nextMap });
        } catch {
          // Non-fatal: still reopen locally
        }
      }
    }
    set({ monthlyClosings: nextMap });

    // Remove the auto-created rollover transaction so re-closing won't duplicate it
    if (rolloverTxId && transactions.some((t) => t.id === rolloverTxId)) {
      await get().deleteTransaction(rolloverTxId);
      if (get().lastDeleted?.id === rolloverTxId) {
        set({ lastDeleted: null });
      }
    }
  },

  upsertTetPlan: (year, plan) => {
    const { session, tetPlans } = get();
    const key = String(year);
    const nextPlan: TetPlan = {
      ...plan,
      year,
      updated_at: new Date().toISOString(),
    };
    const nextMap: TetPlansMap = {
      ...tetPlans,
      [key]: nextPlan,
    };
    if (session) {
      saveFamilyPrefs(session.family_code, { tetPlans: nextMap });
      if (session.mode === 'neon' && session.token) {
        void neonUpdateFamily(session.token, { tet_plans: nextMap }).catch(() => {});
      }
    }
    set({ tetPlans: nextMap });
  },

  addTransaction: async ({
    tx_type = 'expense',
    payment_method = 'cash',
    member_id,
    zone,
    category,
    amount,
    note,
    tet_year = null,
    spent_at,
  }) => {
    const { session, transactions, monthlyClosings } = get();
    if (!session) return null;

    const targetSpentAt = spent_at ? new Date(spent_at).toISOString() : new Date().toISOString();
    if (isMonthClosed(monthlyClosings, targetSpentAt)) {
      set({ error: getClosedMonthErrorMessage(targetSpentAt) });
      return null;
    }

    const cleanTetYear =
      tet_year && Number.isFinite(Number(tet_year)) && Number(tet_year) >= 2020
        ? Math.round(Number(tet_year))
        : null;

    const newTx: Transaction = {
      id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      family_id: session.id,
      tx_type,
      payment_method: tx_type === 'income' ? 'cash' : payment_method,
      member_id,
      zone,
      category,
      amount,
      note: note.trim(),
      tet_year: cleanTetYear,
      spent_at: spent_at ? new Date(spent_at).toISOString() : new Date().toISOString(),
    };

    const triggerBurst = () => {
      if (zone !== 'income') {
        const burstId = Date.now();
        set({
          lastBurst: {
            id: burstId,
            zone,
            isSavings: category === 'savings',
            color: ZONES[zone].color,
          },
        });
        setTimeout(() => {
          if (get().lastBurst?.id === burstId) {
            set({ lastBurst: null });
          }
        }, 1800);
      }
    };

    if (session.mode === 'neon' && session.token) {
      try {
        const res = await neonAddTransaction(session.token, {
          tx_type,
          payment_method: newTx.payment_method ?? 'cash',
          member_id,
          zone,
          category,
          amount,
          note: newTx.note,
          tet_year: cleanTetYear,
          spent_at: newTx.spent_at,
        });
        set({ transactions: [res.transaction, ...transactions] });
        triggerBurst();
        return res.transaction;
      } catch (err) {
        set({ error: err instanceof Error ? err.message : 'Lỗi lưu giao dịch.' });
        return null;
      }
    }

    if (session.mode === 'supabase') {
      const supabase = await getSupabase();
      if (supabase) {
        const { data, error } = await supabase
          .from('transactions')
          .insert({
            family_id: session.id,
            tx_type,
            payment_method: newTx.payment_method,
            member_id,
            zone,
            category,
            amount,
            note: newTx.note,
            spent_at: newTx.spent_at,
          })
          .select()
          .single();
        if (error) {
          set({ error: error.message });
          return null;
        }
        const created = { ...(data as Transaction), tet_year: cleanTetYear };
        set({ transactions: [created, ...transactions] });
        triggerBurst();
        return created;
      }
    }

    const updated = [newTx, ...transactions];
    set({ transactions: updated });
    triggerBurst();
    const families = loadLocalFamilies();
    if (families[session.family_code]) {
      families[session.family_code].transactions = updated;
      saveLocalFamilies(families);
    }
    return newTx;
  },

  updateTransaction: async (
    id,
    { tx_type = 'expense', payment_method = 'cash', member_id, zone, category, amount, note, tet_year, spent_at }
  ) => {
    const { session, transactions, monthlyClosings } = get();
    if (!session) return false;

    const existing = transactions.find((t) => t.id === id);
    if (existing && isMonthClosed(monthlyClosings, existing.spent_at)) {
      set({ error: getClosedMonthErrorMessage(existing.spent_at) });
      return false;
    }
    const nextSpentAt = spent_at
      ? new Date(spent_at).toISOString()
      : existing?.spent_at ?? new Date().toISOString();
    if (isMonthClosed(monthlyClosings, nextSpentAt)) {
      set({ error: getClosedMonthErrorMessage(nextSpentAt) });
      return false;
    }

    const resolvedTetYear =
      tet_year !== undefined
        ? tet_year && Number.isFinite(Number(tet_year)) && Number(tet_year) >= 2020
          ? Math.round(Number(tet_year))
          : null
        : existing?.tet_year ?? null;

    const updatedTx: Transaction = {
      id,
      family_id: session.id,
      tx_type,
      payment_method: tx_type === 'income' ? 'cash' : payment_method,
      member_id,
      zone,
      category,
      amount,
      note: note.trim(),
      tet_year: resolvedTetYear,
      spent_at: nextSpentAt,
    };

    if (session.mode === 'neon' && session.token) {
      try {
        const res = await neonUpdateTransaction(session.token, id, {
          tx_type,
          payment_method: updatedTx.payment_method ?? 'cash',
          member_id,
          zone,
          category,
          amount,
          note: updatedTx.note,
          tet_year: resolvedTetYear,
          spent_at: updatedTx.spent_at,
        });
        set({
          transactions: transactions.map((t) => (t.id === id ? res.transaction : t)),
        });
        return true;
      } catch (err) {
        set({ error: err instanceof Error ? err.message : 'Lỗi cập nhật giao dịch.' });
        return false;
      }
    }

    if (session.mode === 'supabase') {
      const supabase = await getSupabase();
      if (supabase) {
        const { error } = await supabase
          .from('transactions')
          .update({
            tx_type,
            payment_method: updatedTx.payment_method,
            member_id,
            zone,
            category,
            amount,
            note: updatedTx.note,
            spent_at: updatedTx.spent_at,
          })
          .eq('id', id);
        if (error) {
          set({ error: error.message });
          return false;
        }
      }
    }

    const updated = transactions.map((t) => (t.id === id ? updatedTx : t));
    set({ transactions: updated });

    if (session.mode === 'local') {
      const families = loadLocalFamilies();
      if (families[session.family_code]) {
        families[session.family_code].transactions = updated;
        saveLocalFamilies(families);
      }
    }
    return true;
  },

  deleteTransaction: async (id: string) => {
    const { session, transactions, monthlyClosings } = get();
    if (!session) return false;

    const targetTx = transactions.find((t) => t.id === id) ?? null;
    if (targetTx && isMonthClosed(monthlyClosings, targetTx.spent_at)) {
      set({ error: getClosedMonthErrorMessage(targetTx.spent_at) });
      return false;
    }

    if (session.mode === 'neon' && session.token) {
      try {
        await neonDeleteTransaction(session.token, id);
      } catch (err) {
        set({ error: err instanceof Error ? err.message : 'Lỗi xóa giao dịch.' });
        return false;
      }
    }

    if (session.mode === 'supabase') {
      const supabase = await getSupabase();
      if (supabase) {
        const { error } = await supabase.from('transactions').delete().eq('id', id);
        if (error) {
          set({ error: error.message });
          return false;
        }
      }
    }

    const updated = transactions.filter((t) => t.id !== id);
    set({ transactions: updated, lastDeleted: targetTx });

    if (targetTx) {
      setTimeout(() => {
        if (get().lastDeleted?.id === targetTx.id) {
          set({ lastDeleted: null });
        }
      }, 6000);
    }

    if (session.mode === 'local') {
      const families = loadLocalFamilies();
      if (families[session.family_code]) {
        families[session.family_code].transactions = updated;
        saveLocalFamilies(families);
      }
    }
    return true;
  },

  undoDelete: async () => {
    const { lastDeleted, addTransaction } = get();
    if (!lastDeleted) return;
    set({ lastDeleted: null });
    await addTransaction({
      tx_type: lastDeleted.tx_type ?? (lastDeleted.zone === 'income' ? 'income' : 'expense'),
      payment_method: lastDeleted.payment_method ?? 'cash',
      member_id: lastDeleted.member_id,
      zone: lastDeleted.zone,
      category: lastDeleted.category,
      amount: lastDeleted.amount,
      note: lastDeleted.note,
      tet_year: lastDeleted.tet_year ?? null,
      spent_at: lastDeleted.spent_at,
    });
  },

  dismissUndo: () => set({ lastDeleted: null }),
}));
