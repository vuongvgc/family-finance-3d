import { convertLunar2Solar, convertSolar2Lunar } from '../lib/lunarCalendar';

export type PersonMemberId = 'chong' | 'vo' | 'winie' | 'ngoai' | 'noi';
export type MemberId = 'family' | PersonMemberId;
export type MemberFilter = MemberId | 'all';
export type ZoneId =
  | 'home'
  | 'daily'
  | 'car'
  | 'motorbike'
  | 'shopping'
  | 'education'
  | 'travel';
export type TransactionType = 'expense' | 'income';
export type PaymentMethod = 'cash' | 'credit_card';

export interface FamilyMember {
  id: MemberId;
  name: string;
  role: string;
  color: string;
  accentColor: string;
  skinColor: string;
  hairColor: string;
  heightScale: number;
  emoji: string;
  isShared?: boolean;
}

export interface CategoryMeta {
  id: string;
  zone: ZoneId;
  label: string;
  color: string;
  bgClass: string;
  isPositive?: boolean; // e.g., savings
  forMembers?: MemberId[]; // Personalized visibility per member; undefined = all
  suggestions: string[];
}

export interface ZoneMeta {
  id: ZoneId;
  label: string;
  subtitle: string;
  color: string;
  emoji: string;
}

export interface Transaction {
  id: string;
  family_id: string;
  tx_type?: TransactionType; // defaults to 'expense' for backward compatibility
  payment_method?: PaymentMethod; // defaults to 'cash'
  member_id: MemberId;
  zone: ZoneId | 'income';
  category: string;
  amount: number;
  note: string;
  tet_year?: number | null; // Optional Lunar Tết year tag (e.g., 2027) for cross-month Tết tracking
  spent_at: string; // ISO string
}

export interface RecurringTemplate {
  id: string;
  tx_type: TransactionType;
  payment_method?: PaymentMethod;
  member_id: MemberId;
  zone: ZoneId | 'income';
  category: string;
  amount: number;
  note: string;
  due_day?: number; // Day of month (1-31) for bill/credit-card reminder
}

export interface IncomeCategoryMeta {
  id: string;
  label: string;
  color: string;
  suggestions: string[];
}

export const INCOME_CATEGORIES: IncomeCategoryMeta[] = [
  {
    id: 'salary',
    label: 'Lương tháng',
    color: '#10b981',
    suggestions: ['Lương tháng Chồng', 'Lương tháng Vợ'],
  },
  {
    id: 'bonus',
    label: 'Thưởng / Hoa hồng',
    color: '#0ea5e9',
    suggestions: ['Thưởng dự án', 'Thưởng quý / lễ'],
  },
  {
    id: 'side_income',
    label: 'Thu nhập phụ',
    color: '#8b5cf6',
    suggestions: ['Freelance / làm thêm', 'Lãi tiết kiệm / cổ tức', 'Cho thuê / bán đồ'],
  },
  {
    id: 'other_income',
    label: 'Thu khác',
    color: '#f59e0b',
    suggestions: ['Ông bà cho Winie', 'Hoàn tiền / tiền thưởng'],
  },
];

export interface DreamGoal {
  title: string;
  target: number;
}

export type RolloverTarget = 'family_savings' | 'winie_piggy' | 'none';

export interface MonthlyClosingRecord {
  period_key: string; // YYYY-MM (1-indexed month)
  closed_at?: string; // ISO timestamp when month was officially closed
  rollover_amount?: number;
  rollover_target?: RolloverTarget;
  rollover_tx_id?: string;
  credit_card_settled_at?: string; // ISO timestamp when credit card statement was marked paid
  credit_card_settled_amount?: number;
  note?: string;
}

export type MonthlyClosingsMap = Record<string, MonthlyClosingRecord>;

export function getPeriodKey(year: number, month0: number): string {
  return `${year}-${String(month0 + 1).padStart(2, '0')}`;
}

export function getPeriodKeyFromDate(dateInput?: string | Date): string {
  if (!dateInput) {
    const now = new Date();
    return getPeriodKey(now.getFullYear(), now.getMonth());
  }
  if (typeof dateInput === 'string' && /^\d{4}-\d{2}(-\d{2})?$/.test(dateInput.trim())) {
    return dateInput.trim().slice(0, 7);
  }
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) {
    const now = new Date();
    return getPeriodKey(now.getFullYear(), now.getMonth());
  }
  return getPeriodKey(d.getFullYear(), d.getMonth());
}

export function formatPeriodKeyLabel(periodKey: string): string {
  const [y, m] = periodKey.split('-');
  if (!y || !m) return periodKey;
  return `T${Number(m)}/${y}`;
}

export function isMonthClosed(
  monthlyClosings: MonthlyClosingsMap | undefined,
  dateInput?: string | Date
): boolean {
  if (!monthlyClosings) return false;
  const key = getPeriodKeyFromDate(dateInput);
  return Boolean(monthlyClosings[key]?.closed_at);
}

export function getClosedMonthErrorMessage(dateInput?: string | Date): string {
  const label = formatPeriodKeyLabel(getPeriodKeyFromDate(dateInput));
  return `Tháng ${label} đã chốt sổ. Hãy bấm "Mở lại" trong Báo cáo nếu muốn thêm, sửa hoặc xóa giao dịch.`;
}

export type AssetType = 'land' | 'gold' | 'cash' | 'stock' | 'crypto' | 'other';

export type GoldTypeCode =
  | 'SJ9999'
  | 'SJL1L10'
  | 'DOHNL'
  | 'DOHCML'
  | 'PQHNVM'
  | 'BT9999NTT';

export type GoldUnit = 'chi' | 'luong';

export interface GoldPriceQuote {
  type_code: string;
  name: string;
  buy_price: number; // VNĐ / lượng (10 chỉ)
  sell_price: number; // VNĐ / lượng (10 chỉ)
  change_buy: number;
  change_sell: number;
  source: string;
  updated_at: string;
}

export const GOLD_TYPE_META: Record<
  GoldTypeCode,
  { code: GoldTypeCode; label: string; shortLabel: string }
> = {
  SJ9999: { code: 'SJ9999', label: 'Nhẫn trơn SJC 9999', shortLabel: 'Nhẫn SJC 9999' },
  SJL1L10: { code: 'SJL1L10', label: 'Vàng miếng SJC', shortLabel: 'SJC Miếng' },
  DOHNL: { code: 'DOHNL', label: 'DOJI Hà Nội', shortLabel: 'DOJI HN' },
  DOHCML: { code: 'DOHCML', label: 'DOJI TP.HCM', shortLabel: 'DOJI HCM' },
  PQHNVM: { code: 'PQHNVM', label: 'PNJ 9999', shortLabel: 'PNJ 9999' },
  BT9999NTT: {
    code: 'BT9999NTT',
    label: 'Bảo Tín Minh Châu 9999',
    shortLabel: 'BTMC 9999',
  },
};

export const GOLD_TYPE_LIST: GoldTypeCode[] = [
  'SJ9999',
  'SJL1L10',
  'PQHNVM',
  'DOHCML',
  'DOHNL',
  'BT9999NTT',
];

export type WeatherCondition =
  | 'clear'
  | 'partly_cloudy'
  | 'cloudy'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'heavy_rain'
  | 'thunderstorm';

export type WeatherCityKey =
  | 'hcm'
  | 'hanoi'
  | 'danang'
  | 'cantho'
  | 'haiphong'
  | 'dalat'
  | 'nhatrang'
  | 'hue';

export interface WeatherCityMeta {
  key: WeatherCityKey;
  name: string;
  shortName: string;
  latitude: number;
  longitude: number;
}

export interface WeatherLocationConfig {
  mode: 'preset' | 'gps';
  key: string;
  name: string;
  shortName: string;
  latitude: number;
  longitude: number;
}

export const WEATHER_CITIES: WeatherCityMeta[] = [
  { key: 'hcm', name: 'TP. Hồ Chí Minh', shortName: 'TP.HCM', latitude: 10.8231, longitude: 106.6297 },
  { key: 'hanoi', name: 'Hà Nội', shortName: 'Hà Nội', latitude: 21.0285, longitude: 105.8542 },
  { key: 'danang', name: 'Đà Nẵng', shortName: 'Đà Nẵng', latitude: 16.0544, longitude: 108.2022 },
  { key: 'cantho', name: 'Cần Thơ', shortName: 'Cần Thơ', latitude: 10.0452, longitude: 105.7469 },
  { key: 'haiphong', name: 'Hải Phòng', shortName: 'Hải Phòng', latitude: 20.8449, longitude: 106.6881 },
  { key: 'dalat', name: 'Đà Lạt', shortName: 'Đà Lạt', latitude: 11.9404, longitude: 108.4583 },
  { key: 'nhatrang', name: 'Nha Trang', shortName: 'Nha Trang', latitude: 12.2388, longitude: 109.1967 },
  { key: 'hue', name: 'Huế', shortName: 'Huế', latitude: 16.4637, longitude: 107.5909 },
];

export interface WeatherData {
  location_key: string;
  location_name: string;
  latitude: number;
  longitude: number;
  temperature: number;
  apparent_temperature: number;
  humidity: number;
  wind_speed: number;
  weather_code: number;
  condition: WeatherCondition;
  description: string;
  is_day: boolean;
  temp_min: number;
  temp_max: number;
  rain_chance: number;
  uv_index: number;
  source: string;
  updated_at: string;
}

export function getWeatherEmoji(condition?: WeatherCondition, isDay = true): string {
  switch (condition) {
    case 'clear':
      return isDay ? '☀️' : '🌙';
    case 'partly_cloudy':
      return isDay ? '🌤️' : '☁️';
    case 'cloudy':
      return '☁️';
    case 'fog':
      return '🌫️';
    case 'drizzle':
      return '🌦️';
    case 'rain':
      return '🌧️';
    case 'heavy_rain':
    case 'thunderstorm':
      return '⛈️';
    default:
      return isDay ? '⛅' : '☁️';
  }
}

export interface AssetItem {
  id: string;
  type: AssetType;
  title: string;
  amount: number;
  note?: string;
  /** Optional gold tracking fields — when set, live value auto-updates from daily gold prices */
  gold_type?: GoldTypeCode;
  gold_quantity?: number;
  gold_unit?: GoldUnit;
}

export const ASSET_TYPE_LIST: AssetType[] = [
  'land',
  'gold',
  'cash',
  'stock',
  'crypto',
  'other',
];

export const ASSET_TYPE_META: Record<
  AssetType,
  { label: string; emoji: string; color: string; bgClass: string; placeholder: string }
> = {
  land: {
    label: 'Đất / BĐS',
    emoji: '🏞️',
    color: '#16a34a',
    bgClass: 'bg-green-100 text-green-800',
    placeholder: 'VD: Hùn đất Long Thành (30%)',
  },
  gold: {
    label: 'Vàng',
    emoji: '🪙',
    color: '#eab308',
    bgClass: 'bg-amber-100 text-amber-800',
    placeholder: 'VD: Vàng cưới / Vàng tích trữ',
  },
  cash: {
    label: 'Tiền mặt / TK',
    emoji: '💵',
    color: '#0ea5e9',
    bgClass: 'bg-sky-100 text-sky-800',
    placeholder: 'VD: Sổ tiết kiệm VCB / Tiền mặt',
  },
  stock: {
    label: 'Chứng khoán',
    emoji: '📈',
    color: '#6366f1',
    bgClass: 'bg-indigo-100 text-indigo-800',
    placeholder: 'VD: Chứng chỉ quỹ / Cổ phiếu FPT',
  },
  crypto: {
    label: 'Crypto',
    emoji: '₿',
    color: '#f97316',
    bgClass: 'bg-orange-100 text-orange-800',
    placeholder: 'VD: BTC / ETH / USDT',
  },
  other: {
    label: 'Tài sản khác',
    emoji: '💎',
    color: '#8b5cf6',
    bgClass: 'bg-violet-100 text-violet-800',
    placeholder: 'VD: Ô tô, cho vay, đồ giá trị',
  },
};

export function getAssetTypeMeta(type: string) {
  return ASSET_TYPE_META[(type as AssetType) in ASSET_TYPE_META ? (type as AssetType) : 'other'];
}

/**
 * Computes the live VNĐ value of an asset.
 * For gold assets linked to a gold_type + gold_quantity, multiplies quantity (in chỉ)
 * by the latest daily market buy_price (VNĐ per lượng / 10). Falls back to stored amount.
 */
export function computeAssetValueVND(
  asset: AssetItem,
  goldPrices?: Record<string, GoldPriceQuote>
): number {
  if (
    asset.type === 'gold' &&
    asset.gold_type &&
    typeof asset.gold_quantity === 'number' &&
    asset.gold_quantity > 0 &&
    goldPrices
  ) {
    const quote = goldPrices[asset.gold_type];
    if (quote && quote.buy_price > 0) {
      const chiCount =
        asset.gold_unit === 'luong' ? asset.gold_quantity * 10 : asset.gold_quantity;
      return Math.round(chiCount * (quote.buy_price / 10));
    }
  }
  return Math.max(0, Math.round(asset.amount || 0));
}

export type DebtType = 'cash_debt' | 'bank_loan' | 'installment';

export interface DebtItem {
  id: string;
  type?: DebtType;
  title: string;
  original_amount: number;
  paid_amount: number;
  monthly_payment?: number;
  due_day?: number;
}

export const DEBT_TYPE_META: Record<
  DebtType,
  { label: string; emoji: string; color: string; bgClass: string }
> = {
  cash_debt: {
    label: 'Nợ tiền mặt',
    emoji: '💸',
    color: '#f97316',
    bgClass: 'bg-orange-100 text-orange-800',
  },
  bank_loan: {
    label: 'Nợ ngân hàng',
    emoji: '🏦',
    color: '#e11d48',
    bgClass: 'bg-rose-100 text-rose-800',
  },
  installment: {
    label: 'Mua trả góp',
    emoji: '🧾',
    color: '#8b5cf6',
    bgClass: 'bg-violet-100 text-violet-800',
  },
};

export interface FamilySession {
  id: string;
  family_code: string;
  family_name: string;
  monthly_budget: number;
  mode: 'neon' | 'supabase' | 'local';
  token?: string;
}

/** Shared household spending bucket ("Chi tiêu chung cả nhà") */
export const COMMON_MEMBER: FamilyMember = {
  id: 'family',
  name: 'Cả nhà',
  role: 'Chi tiêu chung',
  color: '#0f766e',
  accentColor: '#115e59',
  skinColor: '#f5cfa0',
  hairColor: '#1e293b',
  heightScale: 1,
  emoji: '👨‍👩‍👧‍👦',
  isShared: true,
};

/** Individual 3D chibi family members */
export const FAMILY_MEMBERS: FamilyMember[] = [
  {
    id: 'chong',
    name: 'Chồng',
    role: 'Trụ cột',
    color: '#3b82f6',
    accentColor: '#1d4ed8',
    skinColor: '#f5cfa0',
    hairColor: '#1e293b',
    heightScale: 1.08,
    emoji: '👨',
  },
  {
    id: 'vo',
    name: 'Vợ',
    role: 'Tay hòm chìa khóa',
    color: '#f43f5e',
    accentColor: '#be123c',
    skinColor: '#fce0c5',
    hairColor: '#3b2417',
    heightScale: 0.98,
    emoji: '👩',
  },
  {
    id: 'winie',
    name: 'Winie',
    role: 'Bé yêu',
    color: '#f59e0b',
    accentColor: '#d97706',
    skinColor: '#fde6cc',
    hairColor: '#452817',
    heightScale: 0.72,
    emoji: '🧸',
  },
  {
    id: 'ngoai',
    name: 'Ngoại',
    role: 'Ông Bà Ngoại',
    color: '#a855f7',
    accentColor: '#7e22ce',
    skinColor: '#f3d1b0',
    hairColor: '#cbd5e1',
    heightScale: 0.96,
    emoji: '👵',
  },
  {
    id: 'noi',
    name: 'Nội',
    role: 'Ông Bà Nội',
    color: '#14b8a6',
    accentColor: '#0f766e',
    skinColor: '#f1caa5',
    hairColor: '#e2e8f0',
    heightScale: 0.98,
    emoji: '👴',
  },
];

/** All selectable spenders (Shared Household + 5 individuals) */
export const SPENDER_OPTIONS: FamilyMember[] = [COMMON_MEMBER, ...FAMILY_MEMBERS];

export function getMemberMeta(id: MemberId): FamilyMember {
  if (id === 'family') return COMMON_MEMBER;
  return FAMILY_MEMBERS.find((m) => m.id === id) ?? COMMON_MEMBER;
}

export function getMemberDisplayName(
  id: MemberId,
  memberNames?: Partial<Record<MemberId, string>>
): string {
  if (id === 'family') return 'Cả nhà';
  return memberNames?.[id] || getMemberMeta(id).name;
}

export const ZONES: Record<ZoneId, ZoneMeta> = {
  home: {
    id: 'home',
    label: 'Ngôi Nhà',
    subtitle: 'Đi chợ & Cơm nhà, Điện/Nước/WiFi, Tiết kiệm & Nợ',
    color: '#f97316',
    emoji: '🏡',
  },
  daily: {
    id: 'daily',
    label: 'Hằng Ngày & Giải Trí',
    subtitle: 'Ăn sáng, Cà phê, Ăn trưa/chiều, Giải trí & Sức khỏe',
    color: '#8b5cf6',
    emoji: '☕',
  },
  car: {
    id: 'car',
    label: 'Xe Ô Tô',
    subtitle: 'Xăng, bảo dưỡng, gửi xe',
    color: '#0ea5e9',
    emoji: '🚗',
  },
  motorbike: {
    id: 'motorbike',
    label: 'Xe Máy',
    subtitle: 'Xăng, nhớt, sửa chữa',
    color: '#ef4444',
    emoji: '🛵',
  },
  shopping: {
    id: 'shopping',
    label: 'Mua Sắm',
    subtitle: 'Đồ Winie, cá nhân, gia dụng & quà biếu',
    color: '#ec4899',
    emoji: '🛍️',
  },
  education: {
    id: 'education',
    label: 'Giáo Dục',
    subtitle: 'Học của Winie & khóa học Ba/Mẹ',
    color: '#6366f1',
    emoji: '📚',
  },
  travel: {
    id: 'travel',
    label: 'Du Lịch',
    subtitle: 'Vé máy bay, khách sạn & chi phí chuyến đi',
    color: '#06b6d4',
    emoji: '✈️',
  },
};

export const CATEGORIES: CategoryMeta[] = [
  // 1. Home (Chi tiêu gia đình & cố định)
  {
    id: 'food',
    zone: 'home',
    label: 'Đi chợ & Cơm nhà',
    color: '#f97316',
    bgClass: 'bg-orange-100 text-orange-700',
    forMembers: ['family', 'vo', 'chong', 'ngoai', 'noi'],
    suggestions: ['Đi chợ sáng', 'Nấu cơm gia đình', 'Siêu thị thực phẩm', 'Trái cây & đồ tươi'],
  },
  {
    id: 'utilities',
    zone: 'home',
    label: 'Điện, Nước & WiFi',
    color: '#eab308',
    bgClass: 'bg-yellow-100 text-yellow-800',
    forMembers: ['family', 'vo', 'chong'],
    suggestions: ['Tiền điện tháng', 'Tiền nước sinh hoạt', 'Cước Internet WiFi', 'Phí quản lý / rác'],
  },
  {
    id: 'savings',
    zone: 'home',
    label: 'Tiết kiệm',
    color: '#10b981',
    bgClass: 'bg-emerald-100 text-emerald-700',
    isPositive: true,
    forMembers: ['family', 'chong', 'vo', 'winie'],
    suggestions: ['Bỏ heo đất', 'Gửi tiết kiệm tháng', 'Quỹ học tập Winie', 'Quỹ dự phòng'],
  },
  {
    id: 'savings_withdraw',
    zone: 'home',
    label: 'Rút tiết kiệm',
    color: '#0d9488',
    bgClass: 'bg-teal-100 text-teal-800',
    forMembers: ['family', 'chong', 'vo', 'winie'],
    suggestions: ['Rút đi du lịch', 'Rút mua sắm lớn', 'Rút việc đột xuất', 'Rút heo đất mua đồ cho Winie'],
  },
  {
    id: 'debt',
    zone: 'home',
    label: 'Nợ / Trả góp',
    color: '#e11d48',
    bgClass: 'bg-rose-100 text-rose-700',
    forMembers: ['family', 'chong', 'vo'],
    suggestions: ['Trả góp ngân hàng', 'Thanh toán thẻ tín dụng', 'Trả góp điện máy'],
  },

  // 2. Daily Life & Entertainment (Sinh hoạt hằng ngày & Giải trí)
  {
    id: 'daily_meals',
    zone: 'daily',
    label: 'Ăn uống hằng ngày',
    color: '#d97706',
    bgClass: 'bg-amber-100 text-amber-800',
    forMembers: ['chong', 'vo', 'ngoai', 'noi'],
    suggestions: ['Ăn sáng', 'Cà phê', 'Ăn trưa', 'Ăn chiều', 'Trà sữa / Ăn vặt'],
  },
  {
    id: 'daily_entertainment',
    zone: 'daily',
    label: 'Giải trí hằng ngày',
    color: '#8b5cf6',
    bgClass: 'bg-violet-100 text-violet-700',
    forMembers: ['chong', 'vo'],
    suggestions: ['Xem phim', 'Thể thao / Gym', 'Game / Sở thích cá nhân', 'Spa / Thư giãn'],
  },
  {
    id: 'friends_hangout',
    zone: 'daily',
    label: 'Nhậu & Bạn bè',
    color: '#7c3aed',
    bgClass: 'bg-purple-100 text-purple-700',
    forMembers: ['chong', 'vo'],
    suggestions: ['Nhậu với bạn bè', 'Cà phê tụ tập bạn bè', 'Gặp gỡ / giao lưu'],
  },
  {
    id: 'travel_dining',
    zone: 'daily',
    label: 'Đi ăn ngoài & Vui chơi',
    color: '#f97316',
    bgClass: 'bg-orange-100 text-orange-700',
    forMembers: ['family', 'winie', 'chong', 'vo'],
    suggestions: ['Cả nhà đi ăn nhà hàng', 'Khu vui chơi cho Winie', 'Ăn vặt / kem cuối tuần', 'Tiệc gia đình'],
  },
  {
    id: 'health_care',
    zone: 'daily',
    label: 'Sức khỏe & Y tế',
    color: '#14b8a6',
    bgClass: 'bg-teal-100 text-teal-700',
    forMembers: ['family', 'chong', 'vo', 'winie', 'ngoai', 'noi'],
    suggestions: ['Khám bệnh / Bác sĩ', 'Mua thuốc / Vitamin', 'Tiêm ngừa cho Winie', 'Thuốc bổ Nội / Ngoại'],
  },

  // 3. Car
  {
    id: 'car_fuel',
    zone: 'car',
    label: 'Đổ xăng ô tô',
    color: '#0284c7',
    bgClass: 'bg-sky-100 text-sky-700',
    forMembers: ['family', 'chong', 'vo'],
    suggestions: ['Đổ đầy bình xăng A95', 'Đổ xăng đi chơi cuối tuần'],
  },
  {
    id: 'car_maintenance',
    zone: 'car',
    label: 'Bảo dưỡng & Rửa xe',
    color: '#6366f1',
    bgClass: 'bg-indigo-100 text-indigo-700',
    forMembers: ['family', 'chong', 'vo'],
    suggestions: ['Rửa xe + hút bụi', 'Bảo dưỡng định kỳ', 'Thay nhớt ô tô'],
  },
  {
    id: 'car_other',
    zone: 'car',
    label: 'Gửi xe & Phí cầu đường',
    color: '#0ea5e9',
    bgClass: 'bg-cyan-100 text-cyan-700',
    forMembers: ['family', 'chong', 'vo'],
    suggestions: ['Phí gửi xe tháng', 'Nạp ePass / VETC', 'Bảo hiểm thân vỏ'],
  },

  // 4. Motorbike
  {
    id: 'bike_fuel',
    zone: 'motorbike',
    label: 'Xăng xe máy',
    color: '#ef4444',
    bgClass: 'bg-red-100 text-red-700',
    forMembers: ['chong', 'vo', 'ngoai', 'noi'],
    suggestions: ['Đổ đầy bình xe máy', 'Đổ xăng đi chợ'],
  },
  {
    id: 'bike_maintenance',
    zone: 'motorbike',
    label: 'Nhớt & Sửa xe',
    color: '#f59e0b',
    bgClass: 'bg-amber-100 text-amber-700',
    forMembers: ['chong', 'vo', 'ngoai', 'noi'],
    suggestions: ['Thay nhớt máy', 'Vá vỏ / bơm bánh', 'Rửa xe máy'],
  },
  {
    id: 'bike_other',
    zone: 'motorbike',
    label: 'Gửi xe & Khác',
    color: '#f43f5e',
    bgClass: 'bg-rose-100 text-rose-700',
    forMembers: ['chong', 'vo', 'ngoai', 'noi'],
    suggestions: ['Gửi xe siêu thị', 'Mua áo mưa / nón bảo hiểm'],
  },

  // 5. Shopping (Cá nhân hóa chi tiết theo thành viên)
  {
    id: 'shop_winie',
    zone: 'shopping',
    label: 'Sữa, Tã & Đồ dùng bé',
    color: '#f59e0b',
    bgClass: 'bg-amber-100 text-amber-700',
    forMembers: ['winie'],
    suggestions: ['Sữa & ăn dặm Winie', 'Tã / bỉm cho bé', 'Bình sữa & đồ dùng bé'],
  },
  {
    id: 'shop_winie_toys',
    zone: 'shopping',
    label: 'Đồ chơi & Quần áo Winie',
    color: '#fb923c',
    bgClass: 'bg-orange-100 text-orange-700',
    forMembers: ['winie'],
    suggestions: ['Quần áo Winie', 'Đồ chơi Lego / búp bê', 'Giày dép bé', 'Phụ kiện cho bé'],
  },
  {
    id: 'shop_clothes',
    zone: 'shopping',
    label: 'Quần áo & Giày dép',
    color: '#ec4899',
    bgClass: 'bg-pink-100 text-pink-700',
    forMembers: ['chong', 'vo', 'ngoai', 'noi'],
    suggestions: ['Mua sắm quần áo', 'Giày dép / túi xách', 'Đồ mặc nhà'],
  },
  {
    id: 'shop_beauty',
    zone: 'shopping',
    label: 'Mỹ phẩm & Làm đẹp',
    color: '#f43f5e',
    bgClass: 'bg-rose-100 text-rose-700',
    forMembers: ['vo', 'chong'],
    suggestions: ['Mỹ phẩm / skincare', 'Nước hoa / son môi', 'Làm tóc / nail / chăm sóc da'],
  },
  {
    id: 'shop_tech',
    zone: 'shopping',
    label: 'Công nghệ & Phụ kiện',
    color: '#0ea5e9',
    bgClass: 'bg-sky-100 text-sky-700',
    forMembers: ['chong', 'vo'],
    suggestions: ['Phụ kiện điện thoại / laptop', 'Tai nghe / đồ công nghệ', 'Dịch vụ số / app'],
  },
  {
    id: 'shop_home',
    zone: 'shopping',
    label: 'Đồ gia dụng',
    color: '#8b5cf6',
    bgClass: 'bg-violet-100 text-violet-700',
    forMembers: ['family', 'vo', 'chong'],
    suggestions: ['Đồ bếp / siêu thị', 'Nước giặt & đồ sinh hoạt', 'Đồ decor nhà'],
  },
  {
    id: 'shop_gifts',
    zone: 'shopping',
    label: 'Quà Nội / Ngoại',
    color: '#14b8a6',
    bgClass: 'bg-teal-100 text-teal-700',
    forMembers: ['family', 'ngoai', 'noi', 'chong', 'vo'],
    suggestions: ['Biếu Nội', 'Biếu Ngoại', 'Thuốc bổ & trái cây', 'Phụ dưỡng ông bà'],
  },

  // 6. Education (Cá nhân hóa chi tiết: 2 góc cho Winie, 2 góc cho Ba/Mẹ)
  {
    id: 'edu_winie',
    zone: 'education',
    label: 'Học phí trường Winie',
    color: '#f59e0b',
    bgClass: 'bg-amber-100 text-amber-700',
    forMembers: ['winie'],
    suggestions: ['Học phí trường Winie', 'Tiền ăn bán trú', 'Đồng phục & phí đầu năm'],
  },
  {
    id: 'edu_winie_skills',
    zone: 'education',
    label: 'Năng khiếu & Sách Winie',
    color: '#f97316',
    bgClass: 'bg-orange-100 text-orange-700',
    forMembers: ['winie'],
    suggestions: ['Lớp tiếng Anh Winie', 'Học vẽ / đàn / bơi', 'Sách truyện & đồ học tập'],
  },
  {
    id: 'edu_parents',
    zone: 'education',
    label: 'Khóa học & Công cụ AI',
    color: '#6366f1',
    bgClass: 'bg-indigo-100 text-indigo-700',
    forMembers: ['chong', 'vo'],
    suggestions: ['Khóa học chuyên môn', 'Công cụ AI & học tập', 'Phần mềm làm việc'],
  },
  {
    id: 'edu_parents_books',
    zone: 'education',
    label: 'Sách & Chứng chỉ',
    color: '#4f46e5',
    bgClass: 'bg-indigo-100 text-indigo-800',
    forMembers: ['chong', 'vo'],
    suggestions: ['Mua sách / eBook', 'Lệ phí thi chứng chỉ', 'Hội thảo / Workshop'],
  },

  // 7. Travel (Tách riêng 100% cho Du lịch)
  {
    id: 'travel_transport',
    zone: 'travel',
    label: 'Vé máy bay & Di chuyển',
    color: '#0284c7',
    bgClass: 'bg-sky-100 text-sky-700',
    forMembers: ['family', 'chong', 'vo', 'winie'],
    suggestions: ['Vé máy bay', 'Vé tàu / xe du lịch', 'Thuê xe tự lái / taxi du lịch'],
  },
  {
    id: 'travel_hotel',
    zone: 'travel',
    label: 'Khách sạn & Resort',
    color: '#0891b2',
    bgClass: 'bg-cyan-100 text-cyan-700',
    forMembers: ['family', 'chong', 'vo'],
    suggestions: ['Đặt phòng resort', 'Khách sạn / Homestay', 'Villa gia đình'],
  },
  {
    id: 'travel_trip',
    zone: 'travel',
    label: 'Ăn chơi & Chi phí chuyến đi',
    color: '#06b6d4',
    bgClass: 'bg-cyan-100 text-cyan-700',
    forMembers: ['family', 'chong', 'vo', 'winie'],
    suggestions: ['Vé tham quan du lịch', 'Ăn uống khi đi du lịch', 'Mua đặc sản / quà du lịch', 'Chi phí đi du lịch gia đình'],
  },
];

/**
 * Returns categories belonging to a zone, filtered for a specific member (personalized!).
 * When member is 'all', returns all categories in the zone.
 */
export function getCategoriesForMember(zone: ZoneId, member: MemberFilter): CategoryMeta[] {
  return CATEGORIES.filter(
    (c) =>
      c.zone === zone &&
      (member === 'all' || !c.forMembers || c.forMembers.includes(member))
  );
}

/**
 * Returns whether a specific category applies to the active member filter.
 */
export function isCategoryForMember(categoryId: string, member: MemberFilter): boolean {
  if (member === 'all') return true;
  const cat = CATEGORIES.find((c) => c.id === categoryId);
  if (!cat) return true;
  return !cat.forMembers || cat.forMembers.includes(member);
}

/**
 * Returns zones that have at least one category relevant to the selected member.
 */
export function getZonesForMember(member: MemberFilter): ZoneId[] {
  const allZones = Object.keys(ZONES) as ZoneId[];
  if (member === 'all') return allZones;
  return allZones.filter((z) => getCategoriesForMember(z, member).length > 0);
}

/**
 * Backward-compatible zone resolver: maps legacy transactions (e.g., old daily_meals in 'home',
 * or old friends_hangout / travel_dining in 'travel') to their restructured zone automatically!
 */
export function resolveTransactionZone(
  tx: Pick<Transaction, 'tx_type' | 'zone' | 'category'>
): ZoneId | 'income' {
  if (tx.tx_type === 'income' || tx.zone === 'income') return 'income';
  const cat = CATEGORIES.find((c) => c.id === tx.category);
  if (cat) return cat.zone;
  if (tx.zone in ZONES) return tx.zone as ZoneId;
  return 'home';
}

/**
 * Returns whether a transaction category is a savings deposit or withdrawal
 * (excluded from monthly regular spending so savings transfers aren't double-counted).
 */
export function isSavingsCategory(category: string): boolean {
  return category === 'savings' || category === 'savings_withdraw';
}

/** Computes cumulative family savings balance (deposits - withdrawals), excluding Winie's separate piggy bank. */
export function computeFamilySavingsBalance(transactions: Transaction[]): number {
  return Math.max(
    0,
    transactions
      .filter(
        (t) =>
          t.member_id !== 'winie' &&
          t.tx_type !== 'income' &&
          t.zone !== 'income' &&
          isSavingsCategory(t.category)
      )
      .reduce((s, t) => s + (t.category === 'savings_withdraw' ? -t.amount : t.amount), 0)
  );
}

/** Computes Winie's separate all-time piggy bank balance (deposits - withdrawals). */
export function computeWiniePiggyBalance(transactions: Transaction[]): number {
  return Math.max(
    0,
    transactions
      .filter(
        (t) =>
          t.member_id === 'winie' &&
          t.tx_type !== 'income' &&
          t.zone !== 'income' &&
          isSavingsCategory(t.category)
      )
      .reduce((s, t) => s + (t.category === 'savings_withdraw' ? -t.amount : t.amount), 0)
  );
}

/**
 * Computes credit card statement totals and unpaid balances per month (YYYY-MM) and across all time.
 * Settling a credit card statement clears its unpaid debt from Net Worth without double-counting expenses.
 */
export function computeCreditCardSettlementSummary(
  transactions: Transaction[],
  monthlyClosings: MonthlyClosingsMap = {}
): {
  totalUnpaidAllTime: number;
  byMonth: Record<
    string,
    { spent: number; settled: number; unpaid: number; isSettled: boolean; settledAt?: string }
  >;
} {
  const spentByMonth: Record<string, number> = {};
  for (const tx of transactions) {
    if (tx.tx_type === 'income' || tx.zone === 'income') continue;
    if (tx.payment_method !== 'credit_card') continue;
    const d = new Date(tx.spent_at);
    if (Number.isNaN(d.getTime())) continue;
    const key = getPeriodKey(d.getFullYear(), d.getMonth());
    spentByMonth[key] = (spentByMonth[key] || 0) + tx.amount;
  }

  const allKeys = new Set<string>([...Object.keys(spentByMonth), ...Object.keys(monthlyClosings)]);
  const byMonth: Record<
    string,
    { spent: number; settled: number; unpaid: number; isSettled: boolean; settledAt?: string }
  > = {};
  let totalUnpaidAllTime = 0;

  for (const key of allKeys) {
    const spent = spentByMonth[key] || 0;
    const rec = monthlyClosings[key];
    const hasSettled = Boolean(rec?.credit_card_settled_at);
    const rawSettled = hasSettled ? (rec?.credit_card_settled_amount ?? spent) : 0;
    const settled = Math.min(spent, Math.max(0, rawSettled));
    const unpaid = Math.max(0, spent - settled);
    totalUnpaidAllTime += unpaid;
    byMonth[key] = {
      spent,
      settled,
      unpaid,
      isSettled: spent > 0 && hasSettled && unpaid === 0,
      settledAt: rec?.credit_card_settled_at,
    };
  }

  return { totalUnpaidAllTime, byMonth };
}

/**
 * Checks whether a recurring template has already been recorded in the given month's transactions.
 * Matches same type + category + (normalized note match OR same member & exact amount).
 */
export function findMatchingRecurringTransaction(
  tpl: RecurringTemplate,
  monthTransactions: Transaction[]
): Transaction | undefined {
  const tplIsIncome = tpl.tx_type === 'income' || tpl.zone === 'income';
  const tplNote = (tpl.note || '').trim().toLowerCase();

  return monthTransactions.find((tx) => {
    const txIsIncome = tx.tx_type === 'income' || tx.zone === 'income';
    if (tplIsIncome !== txIsIncome) return false;
    if (tx.category !== tpl.category) return false;

    const txNote = (tx.note || '').trim().toLowerCase();
    if (tplNote && txNote && (txNote === tplNote || (tplNote.length >= 5 && txNote.includes(tplNote)))) {
      return true;
    }
    return tx.member_id === tpl.member_id && tx.amount === tpl.amount;
  });
}

export type BudgetBucket = 'needs' | 'wants' | 'future';

/** Essential shopping categories (family support, baby essentials, household) count as "Needs". */
const ESSENTIAL_SHOPPING_CATEGORIES = new Set(['shop_gifts', 'shop_winie', 'shop_home']);

/** Classifies an expense into the 50/30/20 rule buckets tuned for Vietnamese households. */
export function classifyBudgetBucket(
  tx: Pick<Transaction, 'tx_type' | 'zone' | 'category'>
): BudgetBucket {
  if (tx.category === 'savings' || tx.category === 'debt' || tx.category === 'edu_parents') {
    return 'future';
  }
  if (ESSENTIAL_SHOPPING_CATEGORIES.has(tx.category)) return 'needs';
  const zone = resolveTransactionZone(tx);
  if (
    zone === 'shopping' ||
    zone === 'travel' ||
    tx.category === 'daily_entertainment' ||
    tx.category === 'friends_hangout' ||
    tx.category === 'travel_dining'
  ) {
    return 'wants';
  }
  return 'needs';
}

function normalizeNoteForCompare(s: string): string {
  return s.toLowerCase().replace(/\s+/g, ' ').trim();
}

/**
 * Finds a previously logged expense that looks like the one being entered:
 * same amount + same note within ~1 day, or a large (>=100k) same-category amount within 7 days.
 */
export function findPossibleDuplicate(
  candidate: { amount: number; note: string; category: string; dateStr: string },
  transactions: Transaction[],
  excludeId?: string
): Transaction | undefined {
  if (!candidate.amount || candidate.amount <= 0) return undefined;
  const target = new Date(`${candidate.dateStr}T12:00:00`).getTime();
  if (!Number.isFinite(target)) return undefined;
  const note = normalizeNoteForCompare(candidate.note || '');

  return transactions.find((t) => {
    if (t.id === excludeId) return false;
    if (t.tx_type === 'income' || t.zone === 'income') return false;
    if (t.amount !== candidate.amount) return false;
    const diffDays = Math.abs(new Date(t.spent_at).getTime() - target) / 86_400_000;
    const sameNote = note.length > 0 && normalizeNoteForCompare(t.note || '') === note;
    if (sameNote && diffDays <= 1.5) return true;
    return candidate.amount >= 100_000 && t.category === candidate.category && diffDays <= 7;
  });
}

export function formatVND(amount: number): string {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatShortVND(amount: number): string {
  if (amount >= 1_000_000) {
    const tr = amount / 1_000_000;
    return `${tr % 1 === 0 ? tr.toFixed(0) : tr.toFixed(1)}tr`;
  }
  if (amount >= 1_000) {
    return `${Math.round(amount / 1_000)}k`;
  }
  return `${amount}đ`;
}

// ============================================================================
// Maintenance & Periodic Home/Vehicle Care Schedule
// ============================================================================

export type MaintenanceCategory = 'car' | 'motorbike' | 'ac' | 'appliance' | 'other';

export interface MaintenanceLogEntry {
  done_at: string; // YYYY-MM-DD
  amount?: number;
  odometer_km?: number;
  note?: string;
}

export interface MaintenanceItem {
  id: string;
  title: string;
  category: MaintenanceCategory;
  interval_months: number;
  last_done_at: string; // YYYY-MM-DD
  next_due_at: string; // YYYY-MM-DD
  remind_before_days: number;
  estimated_cost?: number;
  odometer_km?: number;
  interval_km?: number;
  member_id: MemberId;
  zone: ZoneId;
  expense_category: string;
  note?: string;
  history?: MaintenanceLogEntry[];
}

export const MAINTENANCE_CATEGORY_META: Record<
  MaintenanceCategory,
  {
    label: string;
    emoji: string;
    color: string;
    bgClass: string;
    defaultZone: ZoneId;
    defaultExpenseCategory: string;
    defaultIntervalMonths: number;
    supportsOdometer?: boolean;
  }
> = {
  car: {
    label: 'Xe ô tô',
    emoji: '🚗',
    color: '#0ea5e9',
    bgClass: 'bg-sky-100 text-sky-800',
    defaultZone: 'car',
    defaultExpenseCategory: 'car_maintenance',
    defaultIntervalMonths: 6,
    supportsOdometer: true,
  },
  motorbike: {
    label: 'Xe máy',
    emoji: '🛵',
    color: '#ef4444',
    bgClass: 'bg-rose-100 text-rose-800',
    defaultZone: 'motorbike',
    defaultExpenseCategory: 'bike_maintenance',
    defaultIntervalMonths: 3,
    supportsOdometer: true,
  },
  ac: {
    label: 'Máy lạnh',
    emoji: '❄️',
    color: '#06b6d4',
    bgClass: 'bg-cyan-100 text-cyan-800',
    defaultZone: 'home',
    defaultExpenseCategory: 'utilities',
    defaultIntervalMonths: 4,
  },
  appliance: {
    label: 'Thiết bị nhà',
    emoji: '🏡',
    color: '#f97316',
    bgClass: 'bg-orange-100 text-orange-800',
    defaultZone: 'home',
    defaultExpenseCategory: 'utilities',
    defaultIntervalMonths: 6,
  },
  other: {
    label: 'Khác',
    emoji: '🔧',
    color: '#64748b',
    bgClass: 'bg-slate-100 text-slate-700',
    defaultZone: 'home',
    defaultExpenseCategory: 'utilities',
    defaultIntervalMonths: 6,
  },
};

export interface MaintenancePreset {
  title: string;
  category: MaintenanceCategory;
  interval_months: number;
  estimated_cost: number;
  interval_km?: number;
  remind_before_days: number;
  member_id: MemberId;
  note?: string;
}

export const MAINTENANCE_PRESETS: MaintenancePreset[] = [
  {
    title: 'Vệ sinh máy lạnh',
    category: 'ac',
    interval_months: 4,
    estimated_cost: 300_000,
    remind_before_days: 7,
    member_id: 'family',
    note: 'Vệ sinh lưới lọc + bơm gas kiểm tra',
  },
  {
    title: 'Thay nhớt xe máy',
    category: 'motorbike',
    interval_months: 3,
    estimated_cost: 180_000,
    interval_km: 2000,
    remind_before_days: 7,
    member_id: 'vo',
    note: 'Thay nhớt máy + kiểm tra lốp, phanh',
  },
  {
    title: 'Bảo dưỡng xe ô tô',
    category: 'car',
    interval_months: 6,
    estimated_cost: 2_000_000,
    interval_km: 5000,
    remind_before_days: 14,
    member_id: 'chong',
    note: 'Thay nhớt, lọc gió, kiểm tra phanh & lốp',
  },
  {
    title: 'Đăng kiểm / Bảo hiểm ô tô',
    category: 'car',
    interval_months: 12,
    estimated_cost: 1_500_000,
    remind_before_days: 14,
    member_id: 'chong',
    note: 'Kiểm tra hạn đăng kiểm & bảo hiểm TNDS',
  },
  {
    title: 'Thay lõi lọc nước',
    category: 'appliance',
    interval_months: 6,
    estimated_cost: 450_000,
    remind_before_days: 7,
    member_id: 'family',
    note: 'Thay bộ lõi thô 1-2-3',
  },
  {
    title: 'Vệ sinh máy giặt',
    category: 'appliance',
    interval_months: 6,
    estimated_cost: 400_000,
    remind_before_days: 7,
    member_id: 'family',
    note: 'Vệ sinh lồng giặt & ống thoát nước',
  },
];

export function getTodayDateStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addMonthsToDateStr(dateStr: string, months: number): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return getTodayDateStr();
  }
  const [y, m, d] = parts;
  const targetMonthIndex = m - 1 + Math.max(1, Math.round(months));
  const targetYear = y + Math.floor(targetMonthIndex / 12);
  const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12;
  const lastDayOfTargetMonth = new Date(Date.UTC(targetYear, normalizedMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(d, lastDayOfTargetMonth);
  return `${targetYear}-${String(normalizedMonth + 1).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
}

export function formatDateVN(dateStr: string): string {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function getMaintenanceStatus(
  item: Pick<MaintenanceItem, 'next_due_at' | 'remind_before_days'>,
  todayStr: string = getTodayDateStr()
): { status: 'overdue' | 'due_soon' | 'ok'; daysLeft: number } {
  const parseUtc = (s: string) => {
    const [y, m, d] = s.split('-').map(Number);
    return Date.UTC(y || 2026, (m || 1) - 1, d || 1);
  };
  const diffDays = Math.round((parseUtc(item.next_due_at) - parseUtc(todayStr)) / 86_400_000);
  const remindDays = Math.max(1, Number(item.remind_before_days) || 7);
  if (diffDays < 0) return { status: 'overdue', daysLeft: diffDays };
  if (diffDays <= remindDays) return { status: 'due_soon', daysLeft: diffDays };
  return { status: 'ok', daysLeft: diffDays };
}

// ============================================================================
// Important Family Events & Anniversaries (Solar & Vietnamese Lunar)
// ============================================================================

export type ImportantEventCategory = 'birthday' | 'anniversary' | 'memorial' | 'health' | 'other';
export type EventCalendarType = 'solar' | 'lunar';

export interface ImportantEvent {
  id: string;
  title: string;
  category: ImportantEventCategory;
  calendar: EventCalendarType;
  day: number; // 1 - 31
  month: number; // 1 - 12
  start_year?: number; // Birth year, anniversary year, or exact year for one-time event
  repeat_yearly: boolean;
  remind_before_days: number;
  estimated_budget?: number;
  note?: string;
}

export const IMPORTANT_EVENT_META: Record<
  ImportantEventCategory,
  {
    label: string;
    emoji: string;
    color: string;
    bgClass: string;
    defaultCalendar: EventCalendarType;
    defaultRemindDays: number;
    defaultZone: ZoneId;
    defaultExpenseCategory: string;
  }
> = {
  birthday: {
    label: 'Sinh nhật',
    emoji: '🎂',
    color: '#ec4899',
    bgClass: 'bg-pink-100 text-pink-800',
    defaultCalendar: 'solar',
    defaultRemindDays: 7,
    defaultZone: 'shopping',
    defaultExpenseCategory: 'shop_gifts',
  },
  anniversary: {
    label: 'Kỷ niệm',
    emoji: '💕',
    color: '#f43f5e',
    bgClass: 'bg-rose-100 text-rose-800',
    defaultCalendar: 'solar',
    defaultRemindDays: 7,
    defaultZone: 'daily',
    defaultExpenseCategory: 'travel_dining',
  },
  memorial: {
    label: 'Đám giỗ',
    emoji: '🕯️',
    color: '#d97706',
    bgClass: 'bg-amber-100 text-amber-800',
    defaultCalendar: 'lunar',
    defaultRemindDays: 7,
    defaultZone: 'home',
    defaultExpenseCategory: 'food',
  },
  health: {
    label: 'Tiêm ngừa / Khám',
    emoji: '💉',
    color: '#0d9488',
    bgClass: 'bg-teal-100 text-teal-800',
    defaultCalendar: 'solar',
    defaultRemindDays: 3,
    defaultZone: 'daily',
    defaultExpenseCategory: 'health_care',
  },
  other: {
    label: 'Sự kiện khác',
    emoji: '📅',
    color: '#6366f1',
    bgClass: 'bg-indigo-100 text-indigo-800',
    defaultCalendar: 'solar',
    defaultRemindDays: 7,
    defaultZone: 'home',
    defaultExpenseCategory: 'food',
  },
};

export const DEFAULT_FAMILY_EVENTS: ImportantEvent[] = [
  {
    id: 'evt-sn-chong',
    title: 'Sinh nhật Chồng',
    category: 'birthday',
    calendar: 'solar',
    day: 20,
    month: 3,
    start_year: 1996,
    repeat_yearly: true,
    remind_before_days: 7,
  },
  {
    id: 'evt-sn-vo',
    title: 'Sinh nhật Vợ',
    category: 'birthday',
    calendar: 'solar',
    day: 24,
    month: 3,
    start_year: 1996,
    repeat_yearly: true,
    remind_before_days: 7,
  },
  {
    id: 'evt-sn-winie',
    title: 'Sinh nhật Winie',
    category: 'birthday',
    calendar: 'solar',
    day: 16,
    month: 7,
    start_year: 2023,
    repeat_yearly: true,
    remind_before_days: 7,
  },
  {
    id: 'evt-sn-noi',
    title: 'Sinh nhật Bà Nội',
    category: 'birthday',
    calendar: 'solar',
    day: 23,
    month: 3,
    start_year: 1978,
    repeat_yearly: true,
    remind_before_days: 7,
  },
  {
    id: 'evt-sn-utmy',
    title: 'Sinh nhật Út My',
    category: 'birthday',
    calendar: 'solar',
    day: 23,
    month: 7,
    start_year: 1998,
    repeat_yearly: true,
    remind_before_days: 7,
  },
  {
    id: 'evt-sn-ngoai',
    title: 'Sinh nhật Bà Ngoại',
    category: 'birthday',
    calendar: 'solar',
    day: 17,
    month: 12,
    start_year: 1972,
    repeat_yearly: true,
    remind_before_days: 7,
  },
  {
    id: 'evt-kn-quennhau',
    title: 'Kỷ niệm ngày quen nhau',
    category: 'anniversary',
    calendar: 'solar',
    day: 21,
    month: 12,
    start_year: 2018,
    repeat_yearly: true,
    remind_before_days: 7,
    note: 'Chồng & Vợ yêu nhau từ 21/12/2018',
  },
  {
    id: 'evt-kn-ngaycuoi',
    title: 'Kỷ niệm ngày cưới',
    category: 'anniversary',
    calendar: 'solar',
    day: 8,
    month: 1,
    start_year: 2021,
    repeat_yearly: true,
    remind_before_days: 7,
    note: 'Ngày cưới 08/01/2021',
  },
];

export interface EventOccurrenceInfo {
  nextDateStr: string; // YYYY-MM-DD (solar)
  daysLeft: number; // < 0 only for past non-repeating events
  status: 'today' | 'soon' | 'upcoming' | 'past';
  milestoneYears?: number; // age or anniversary years on that occurrence
  solarLabel: string; // DD/MM/YYYY
  lunarLabel?: string; // DD/MM ÂL
}

function toUtcDateMs(year: number, month: number, day: number): number {
  const maxDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return Date.UTC(year, month - 1, Math.min(day, maxDay));
}

function formatYmd(year: number, month: number, day: number): string {
  const maxDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const clamped = Math.min(day, maxDay);
  return `${year}-${String(month).padStart(2, '0')}-${String(clamped).padStart(2, '0')}`;
}

export function getImportantEventOccurrence(
  evt: ImportantEvent,
  todayStr: string = getTodayDateStr()
): EventOccurrenceInfo {
  const [ty, tm, td] = todayStr.split('-').map(Number);
  const todayMs = Date.UTC(ty, tm - 1, td);
  const remindDays = Math.max(1, Number(evt.remind_before_days) || 7);

  let targetYear = ty;
  let targetMonth = evt.month;
  let targetDay = evt.day;
  let lunarLabel: string | undefined;

  if (evt.calendar === 'lunar') {
    lunarLabel = `${String(evt.day).padStart(2, '0')}/${String(evt.month).padStart(2, '0')} ÂL`;
    const todayLunar = convertSolar2Lunar(td, tm, ty, 7);

    if (!evt.repeat_yearly && evt.start_year) {
      const s = convertLunar2Solar(evt.day, evt.month, evt.start_year, false, 7);
      targetYear = s.year;
      targetMonth = s.month;
      targetDay = s.day;
    } else {
      // Find earliest lunar year whose solar equivalent is >= today
      let chosen = convertLunar2Solar(evt.day, evt.month, todayLunar.year, false, 7);
      if (toUtcDateMs(chosen.year, chosen.month, chosen.day) < todayMs) {
        chosen = convertLunar2Solar(evt.day, evt.month, todayLunar.year + 1, false, 7);
      }
      targetYear = chosen.year;
      targetMonth = chosen.month;
      targetDay = chosen.day;
    }
  } else {
    // Solar calendar
    if (!evt.repeat_yearly && evt.start_year) {
      targetYear = evt.start_year;
    } else {
      const thisYearMs = toUtcDateMs(ty, evt.month, evt.day);
      targetYear = thisYearMs >= todayMs ? ty : ty + 1;
    }
  }

  const targetMs = toUtcDateMs(targetYear, targetMonth, targetDay);
  const daysLeft = Math.round((targetMs - todayMs) / 86_400_000);
  const nextDateStr = formatYmd(targetYear, targetMonth, targetDay);
  const solarLabel = formatDateVN(nextDateStr);

  const milestoneYears =
    evt.repeat_yearly && evt.start_year && targetYear > evt.start_year
      ? targetYear - evt.start_year
      : undefined;

  let status: EventOccurrenceInfo['status'] = 'upcoming';
  if (daysLeft < 0) status = 'past';
  else if (daysLeft === 0) status = 'today';
  else if (daysLeft <= remindDays) status = 'soon';

  return {
    nextDateStr,
    daysLeft,
    status,
    milestoneYears,
    solarLabel,
    lunarLabel,
  };
}

// ============================================================
// Tết Nguyên Đán Budget, Checklist & Lì Xì Planner
// ============================================================

export type TetGroupId =
  | 'gifts_noi'
  | 'gifts_ngoai'
  | 'lixi'
  | 'shopping'
  | 'clothes'
  | 'travel'
  | 'other';

export interface TetGroupMeta {
  id: TetGroupId;
  label: string;
  shortLabel: string;
  emoji: string;
  color: string;
  bgClass: string;
  defaultMember: MemberId;
  defaultZone: ZoneId;
  defaultCategory: string;
}

export const TET_GROUP_META: Record<TetGroupId, TetGroupMeta> = {
  gifts_noi: {
    id: 'gifts_noi',
    label: 'Biếu nhà Nội',
    shortLabel: 'Biếu Nội',
    emoji: '🎁',
    color: '#e11d48',
    bgClass: 'bg-rose-50 text-rose-700 border-rose-200',
    defaultMember: 'noi',
    defaultZone: 'shopping',
    defaultCategory: 'shop_gifts',
  },
  gifts_ngoai: {
    id: 'gifts_ngoai',
    label: 'Biếu nhà Ngoại',
    shortLabel: 'Biếu Ngoại',
    emoji: '🎀',
    color: '#db2777',
    bgClass: 'bg-pink-50 text-pink-700 border-pink-200',
    defaultMember: 'ngoai',
    defaultZone: 'shopping',
    defaultCategory: 'shop_gifts',
  },
  lixi: {
    id: 'lixi',
    label: 'Lì xì Tết',
    shortLabel: 'Lì xì',
    emoji: '🧧',
    color: '#dc2626',
    bgClass: 'bg-red-50 text-red-700 border-red-200',
    defaultMember: 'family',
    defaultZone: 'shopping',
    defaultCategory: 'shop_gifts',
  },
  shopping: {
    id: 'shopping',
    label: 'Sắm Tết & Ăn uống',
    shortLabel: 'Sắm Tết',
    emoji: '🏮',
    color: '#d97706',
    bgClass: 'bg-amber-50 text-amber-800 border-amber-200',
    defaultMember: 'family',
    defaultZone: 'home',
    defaultCategory: 'food',
  },
  clothes: {
    id: 'clothes',
    label: 'Quần áo & Làm đẹp',
    shortLabel: 'Quần áo',
    emoji: '👗',
    color: '#9333ea',
    bgClass: 'bg-purple-50 text-purple-700 border-purple-200',
    defaultMember: 'family',
    defaultZone: 'shopping',
    defaultCategory: 'shop_clothes',
  },
  travel: {
    id: 'travel',
    label: 'Về quê & Du xuân',
    shortLabel: 'Về quê',
    emoji: '🚗',
    color: '#0284c7',
    bgClass: 'bg-sky-50 text-sky-700 border-sky-200',
    defaultMember: 'family',
    defaultZone: 'travel',
    defaultCategory: 'travel_trip',
  },
  other: {
    id: 'other',
    label: 'Chi Tết khác',
    shortLabel: 'Khác',
    emoji: '✨',
    color: '#475569',
    bgClass: 'bg-slate-50 text-slate-700 border-slate-200',
    defaultMember: 'family',
    defaultZone: 'shopping',
    defaultCategory: 'shop_home',
  },
};

export interface TetPlanItem {
  id: string;
  group: TetGroupId;
  title: string;
  estimated: number;
  member_id: MemberId;
  zone: ZoneId;
  category: string;
  done?: boolean;
  tx_id?: string; // Linked real transaction ID once logged
}

export interface TetPlan {
  year: number; // Lunar New Year (e.g., 2027)
  budget: number; // Overall Tết budget target (VND)
  items: TetPlanItem[];
  lixi_denominations?: Record<string, number>; // e.g., { "50000": 20, "100000": 20, "200000": 10, "500000": 4 }
  updated_at?: string;
}

export type TetPlansMap = Record<string, TetPlan>; // Keyed by String(year)

export const LIXI_DENOMINATIONS = [50_000, 100_000, 200_000, 500_000] as const;

const CAN_VN = ['Canh', 'Tân', 'Nhâm', 'Quý', 'Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ'];
const CHI_VN = ['Thân', 'Dậu', 'Tuất', 'Hợi', 'Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi'];

export function getTetCanChi(lunarYear: number): string {
  const can = CAN_VN[((lunarYear % 10) + 10) % 10];
  const chi = CHI_VN[((lunarYear % 12) + 12) % 12];
  return `${can} ${chi}`;
}

/**
 * Returns the active Lunar Tết year to focus on:
 * - Within 15 days after Mùng 1 Tết of year Y → still Y
 * - Otherwise if Mùng 1 Tết of year Y has passed (> 15 days ago) → Y + 1
 */
export function getActiveTetYear(now: Date = new Date()): number {
  const ty = now.getFullYear();
  const tm = now.getMonth() + 1;
  const td = now.getDate();
  const todayMs = Date.UTC(ty, tm - 1, td);
  const tetThisYear = convertLunar2Solar(1, 1, ty, false, 7);
  const tetThisYearMs = Date.UTC(tetThisYear.year, tetThisYear.month - 1, tetThisYear.day);
  const daysSince = Math.round((todayMs - tetThisYearMs) / 86_400_000);
  return daysSince > 15 ? ty + 1 : ty;
}

export interface TetCountdownInfo {
  lunarYear: number;
  canChi: string;
  mung1SolarStr: string; // YYYY-MM-DD
  mung1Display: string; // DD/MM/YYYY
  daysLeft: number; // >0 before Mùng 1, 0 = Mùng 1, <0 after Mùng 1
}

export function getTetCountdownInfo(lunarYear: number, now: Date = new Date()): TetCountdownInfo {
  const solar = convertLunar2Solar(1, 1, lunarYear, false, 7);
  const todayMs = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const tetMs = Date.UTC(solar.year, solar.month - 1, solar.day);
  const daysLeft = Math.round((tetMs - todayMs) / 86_400_000);
  const dd = String(solar.day).padStart(2, '0');
  const mm = String(solar.month).padStart(2, '0');
  return {
    lunarYear,
    canChi: getTetCanChi(lunarYear),
    mung1SolarStr: `${solar.year}-${mm}-${dd}`,
    mung1Display: `${dd}/${mm}/${solar.year}`,
    daysLeft,
  };
}

export function createDefaultTetPlan(lunarYear: number): TetPlan {
  return {
    year: lunarYear,
    budget: 25_000_000,
    lixi_denominations: {
      '50000': 20,
      '100000': 20,
      '200000': 5,
      '500000': 2,
    },
    items: [
      {
        id: `tet-${lunarYear}-noi`,
        group: 'gifts_noi',
        title: 'Biếu Tết nhà Nội (tiền + giỏ quà)',
        estimated: 5_000_000,
        member_id: 'noi',
        zone: 'shopping',
        category: 'shop_gifts',
      },
      {
        id: `tet-${lunarYear}-ngoai`,
        group: 'gifts_ngoai',
        title: 'Biếu Tết nhà Ngoại (tiền + giỏ quà)',
        estimated: 5_000_000,
        member_id: 'ngoai',
        zone: 'shopping',
        category: 'shop_gifts',
      },
      {
        id: `tet-${lunarYear}-lixi`,
        group: 'lixi',
        title: 'Bao lì xì Tết (đổi tiền mới)',
        estimated: 5_000_000,
        member_id: 'family',
        zone: 'shopping',
        category: 'shop_gifts',
      },
      {
        id: `tet-${lunarYear}-food`,
        group: 'shopping',
        title: 'Bánh mứt, mâm ngũ quả & tiệc tất niên',
        estimated: 3_000_000,
        member_id: 'family',
        zone: 'home',
        category: 'food',
      },
      {
        id: `tet-${lunarYear}-decor`,
        group: 'shopping',
        title: 'Hoa mai / đào & trang trí nhà cửa',
        estimated: 1_500_000,
        member_id: 'family',
        zone: 'shopping',
        category: 'shop_home',
      },
      {
        id: `tet-${lunarYear}-winie`,
        group: 'clothes',
        title: 'Áo dài & đồ Tết bé Winie',
        estimated: 1_000_000,
        member_id: 'winie',
        zone: 'shopping',
        category: 'shop_winie',
      },
      {
        id: `tet-${lunarYear}-clothes`,
        group: 'clothes',
        title: 'Quần áo Tết & làm đẹp Vợ Chồng',
        estimated: 2_000_000,
        member_id: 'family',
        zone: 'shopping',
        category: 'shop_clothes',
      },
      {
        id: `tet-${lunarYear}-travel`,
        group: 'travel',
        title: 'Xăng xe / Vé về quê & đi chơi du xuân',
        estimated: 2_000_000,
        member_id: 'family',
        zone: 'travel',
        category: 'travel_trip',
      },
      {
        id: `tet-${lunarYear}-reserve`,
        group: 'other',
        title: 'Dự phòng phát sinh Tết (quà, cỗ bàn)',
        estimated: 500_000,
        member_id: 'family',
        zone: 'shopping',
        category: 'shop_home',
      },
    ],
    updated_at: new Date().toISOString(),
  };
}
