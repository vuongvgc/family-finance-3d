export type MemberId = 'chong' | 'vo' | 'winie' | 'ngoai' | 'noi';
export type MemberFilter = MemberId | 'all';
export type ZoneId = 'home' | 'car' | 'motorbike' | 'shopping' | 'education' | 'travel';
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
}

export interface CategoryMeta {
  id: string;
  zone: ZoneId;
  label: string;
  color: string;
  bgClass: string;
  isPositive?: boolean; // e.g., savings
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

export interface FamilySession {
  id: string;
  family_code: string;
  family_name: string;
  monthly_budget: number;
  mode: 'neon' | 'supabase' | 'local';
  token?: string;
}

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

export const ZONES: Record<ZoneId, ZoneMeta> = {
  home: {
    id: 'home',
    label: 'Ngôi Nhà',
    subtitle: 'Ăn uống, Điện/Nước/WiFi, Tiết kiệm & Nợ',
    color: '#f97316',
    emoji: '🏡',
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
    subtitle: 'Quần áo, đồ Winie, quà biếu',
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
    label: 'Du lịch & Đi chơi',
    subtitle: 'Du lịch, nhà hàng & vui chơi cuối tuần',
    color: '#06b6d4',
    emoji: '✈️',
  },
};

export const CATEGORIES: CategoryMeta[] = [
  // Home
  {
    id: 'food',
    zone: 'home',
    label: 'Đi chợ & Cơm nhà',
    color: '#f97316',
    bgClass: 'bg-orange-100 text-orange-700',
    suggestions: ['Đi chợ sáng', 'Nấu cơm gia đình', 'Sữa & trái cây cho Winie', 'Siêu thị thực phẩm'],
  },
  {
    id: 'daily_meals',
    zone: 'home',
    label: 'Ăn sáng, Cà phê & Ăn ngày',
    color: '#d97706',
    bgClass: 'bg-amber-100 text-amber-800',
    suggestions: ['Ăn sáng', 'Cà phê sáng', 'Ăn trưa / chiều đi làm', 'Ăn tối cá nhân'],
  },
  {
    id: 'utilities',
    zone: 'home',
    label: 'Điện, Nước & WiFi',
    color: '#eab308',
    bgClass: 'bg-yellow-100 text-yellow-800',
    suggestions: ['Tiền điện tháng', 'Tiền nước sinh hoạt', 'Cước Internet WiFi', 'Phí quản lý / rác'],
  },
  {
    id: 'savings',
    zone: 'home',
    label: 'Tiết kiệm',
    color: '#10b981',
    bgClass: 'bg-emerald-100 text-emerald-700',
    isPositive: true,
    suggestions: ['Bỏ heo đất', 'Gửi tiết kiệm tháng', 'Quỹ học tập Winie', 'Quỹ dự phòng'],
  },
  {
    id: 'debt',
    zone: 'home',
    label: 'Nợ / Trả góp',
    color: '#e11d48',
    bgClass: 'bg-rose-100 text-rose-700',
    suggestions: ['Trả góp ngân hàng', 'Thanh toán thẻ tín dụng', 'Trả góp điện máy'],
  },
  // Car
  {
    id: 'car_fuel',
    zone: 'car',
    label: 'Đổ xăng ô tô',
    color: '#0284c7',
    bgClass: 'bg-sky-100 text-sky-700',
    suggestions: ['Đổ đầy bình xăng A95', 'Đổ xăng đi chơi cuối tuần'],
  },
  {
    id: 'car_maintenance',
    zone: 'car',
    label: 'Bảo dưỡng & Rửa xe',
    color: '#6366f1',
    bgClass: 'bg-indigo-100 text-indigo-700',
    suggestions: ['Rửa xe + hút bụi', 'Bảo dưỡng định kỳ', 'Thay nhớt ô tô'],
  },
  {
    id: 'car_other',
    zone: 'car',
    label: 'Gửi xe & Phí cầu đường',
    color: '#0ea5e9',
    bgClass: 'bg-cyan-100 text-cyan-700',
    suggestions: ['Phí gửi xe tháng', 'Nạp ePass / VETC', 'Bảo hiểm thân vỏ'],
  },
  // Motorbike
  {
    id: 'bike_fuel',
    zone: 'motorbike',
    label: 'Xăng xe máy',
    color: '#ef4444',
    bgClass: 'bg-red-100 text-red-700',
    suggestions: ['Đổ đầy bình xe máy', 'Đổ xăng đi chợ'],
  },
  {
    id: 'bike_maintenance',
    zone: 'motorbike',
    label: 'Nhớt & Sửa xe',
    color: '#f59e0b',
    bgClass: 'bg-amber-100 text-amber-700',
    suggestions: ['Thay nhớt máy', 'Vá vỏ / bơm bánh', 'Rửa xe máy'],
  },
  {
    id: 'bike_other',
    zone: 'motorbike',
    label: 'Gửi xe & Khác',
    color: '#f43f5e',
    bgClass: 'bg-rose-100 text-rose-700',
    suggestions: ['Gửi xe siêu thị', 'Mua áo mưa / nón bảo hiểm'],
  },
  // Shopping
  {
    id: 'shop_winie',
    zone: 'shopping',
    label: 'Đồ cho Winie',
    color: '#f59e0b',
    bgClass: 'bg-amber-100 text-amber-700',
    suggestions: ['Quần áo Winie', 'Đồ chơi Lego / sách tranh', 'Tã & đồ dùng bé'],
  },
  {
    id: 'shop_clothes',
    zone: 'shopping',
    label: 'Quần áo & Cá nhân',
    color: '#ec4899',
    bgClass: 'bg-pink-100 text-pink-700',
    suggestions: ['Mua sắm quần áo', 'Mỹ phẩm / chăm sóc da', 'Giày dép'],
  },
  {
    id: 'shop_home',
    zone: 'shopping',
    label: 'Đồ gia dụng',
    color: '#8b5cf6',
    bgClass: 'bg-violet-100 text-violet-700',
    suggestions: ['Đồ bếp / siêu thị', 'Nước giặt & đồ sinh hoạt', 'Đồ decor nhà'],
  },
  {
    id: 'shop_gifts',
    zone: 'shopping',
    label: 'Quà Nội / Ngoại',
    color: '#14b8a6',
    bgClass: 'bg-teal-100 text-teal-700',
    suggestions: ['Biếu Nội', 'Biếu Ngoại', 'Thuốc bổ & trái cây'],
  },
  // Education
  {
    id: 'edu_winie',
    zone: 'education',
    label: 'Học của Winie',
    color: '#f59e0b',
    bgClass: 'bg-amber-100 text-amber-700',
    suggestions: ['Học phí trường Winie', 'Lớp năng khiếu / tiếng Anh', 'Sách truyện & dụng cụ học'],
  },
  {
    id: 'edu_parents',
    zone: 'education',
    label: 'Học của Ba / Mẹ',
    color: '#6366f1',
    bgClass: 'bg-indigo-100 text-indigo-700',
    suggestions: ['Khóa học chuyên môn', 'Mua sách / eBook', 'Công cụ AI & học tập', 'Lệ phí thi chứng chỉ'],
  },
  // Travel & Family Outing
  {
    id: 'friends_hangout',
    zone: 'travel',
    label: 'Nhậu & Bạn bè',
    color: '#8b5cf6',
    bgClass: 'bg-violet-100 text-violet-700',
    suggestions: ['Nhậu với bạn bè', 'Cà phê tụ tập bạn bè', 'Gặp gỡ / giao lưu'],
  },
  {
    id: 'travel_dining',
    zone: 'travel',
    label: 'Cả nhà đi ăn & Vui chơi',
    color: '#f97316',
    bgClass: 'bg-orange-100 text-orange-700',
    suggestions: ['Gia đình đi ăn nhà hàng', 'Khu vui chơi cho Winie', 'Xem phim / cà phê cuối tuần'],
  },
  {
    id: 'travel_trip',
    zone: 'travel',
    label: 'Du lịch & Nghỉ dưỡng',
    color: '#06b6d4',
    bgClass: 'bg-cyan-100 text-cyan-700',
    suggestions: ['Vé máy bay / tàu xe', 'Đặt phòng khách sạn / resort', 'Chi phí đi du lịch gia đình'],
  },
];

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
