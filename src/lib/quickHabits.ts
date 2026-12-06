import {
  resolveTransactionZone,
  type MemberFilter,
  type MemberId,
  type Transaction,
  type ZoneId,
} from '../types/finance';

export interface QuickHabitPreset {
  id: string;
  emoji: string;
  label: string;
  member_id: MemberId;
  zone: ZoneId;
  category: string;
  amount: number;
  note: string;
}

function getDefaultHabitsFor(targetMember: MemberId): QuickHabitPreset[] {
  if (targetMember === 'winie') {
    return [
      {
        id: 'def-winie-milk',
        emoji: '🍼',
        label: 'Sữa Winie',
        member_id: 'winie',
        zone: 'shopping',
        category: 'shop_winie',
        amount: 450_000,
        note: 'Mua sữa cho Winie',
      },
      {
        id: 'def-winie-play',
        emoji: '🎡',
        label: 'Khu vui chơi',
        member_id: 'winie',
        zone: 'daily',
        category: 'travel_dining',
        amount: 150_000,
        note: 'Khu vui chơi cho Winie',
      },
      {
        id: 'def-winie-toy',
        emoji: '🧸',
        label: 'Đồ chơi bé',
        member_id: 'winie',
        zone: 'shopping',
        category: 'shop_winie',
        amount: 200_000,
        note: 'Mua đồ chơi / sách cho Winie',
      },
    ];
  }

  if (targetMember === 'family') {
    return [
      {
        id: 'def-fam-market',
        emoji: '🥬',
        label: 'Đi chợ',
        member_id: 'family',
        zone: 'home',
        category: 'food',
        amount: 250_000,
        note: 'Đi chợ nấu cơm nhà',
      },
      {
        id: 'def-fam-supermarket',
        emoji: '🛒',
        label: 'Siêu thị',
        member_id: 'family',
        zone: 'home',
        category: 'food',
        amount: 500_000,
        note: 'Đi siêu thị thực phẩm',
      },
      {
        id: 'def-fam-dining',
        emoji: '🍽️',
        label: 'Cả nhà đi ăn',
        member_id: 'family',
        zone: 'daily',
        category: 'travel_dining',
        amount: 600_000,
        note: 'Cả nhà đi ăn ngoài',
      },
      {
        id: 'def-fam-fuel',
        emoji: '⛽',
        label: 'Xăng ô tô',
        member_id: 'family',
        zone: 'car',
        category: 'car_fuel',
        amount: 800_000,
        note: 'Đổ xăng ô tô',
      },
    ];
  }

  return [
    {
      id: 'def-coffee',
      emoji: '☕',
      label: 'Cà phê',
      member_id: targetMember,
      zone: 'daily',
      category: 'daily_meals',
      amount: 35_000,
      note: 'Cà phê sáng',
    },
    {
      id: 'def-breakfast',
      emoji: '🍜',
      label: 'Ăn sáng',
      member_id: targetMember,
      zone: 'daily',
      category: 'daily_meals',
      amount: 45_000,
      note: 'Ăn sáng',
    },
    {
      id: 'def-lunch',
      emoji: '🍱',
      label: 'Ăn trưa',
      member_id: targetMember,
      zone: 'daily',
      category: 'daily_meals',
      amount: 55_000,
      note: 'Ăn trưa',
    },
    {
      id: 'def-bike-fuel',
      emoji: '🛵',
      label: 'Xăng xe máy',
      member_id: targetMember,
      zone: 'motorbike',
      category: 'bike_fuel',
      amount: 80_000,
      note: 'Đổ xăng xe máy',
    },
  ];
}

function guessHabitEmoji(category: string, note: string): string {
  const lower = note.toLowerCase();
  if (/cafe|cà phê|bạc xỉu/i.test(lower)) return '☕';
  if (/trà sữa/i.test(lower)) return '🧋';
  if (/ăn sáng|phở|bún|bánh mì|hủ tiếu/i.test(lower)) return '🍜';
  if (/ăn trưa|cơm/i.test(lower)) return '🍱';
  if (/ăn chiều|ăn tối/i.test(lower)) return '🍲';
  if (/xăng/i.test(lower)) return '⛽';
  if (/đi chợ|siêu thị/i.test(lower)) return '🥬';
  if (/nhậu|bia/i.test(lower)) return '🍻';
  if (/phim|gym|thể thao/i.test(lower)) return '🎬';
  if (category === 'shop_winie') return '🧸';
  if (category === 'daily_meals') return '🍽️';
  if (category === 'daily_entertainment') return '🎮';
  return '⚡';
}

/**
 * Computes up to 4 smart 1-tap daily habits from the member's actual history,
 * topped up with sensible Vietnamese daily defaults so it is useful from day 1.
 */
export function computeQuickHabits(
  transactions: Transaction[],
  activeMember: MemberFilter,
  deviceMember: MemberId | null
): QuickHabitPreset[] {
  const targetMember: MemberId =
    activeMember !== 'all' ? activeMember : deviceMember ?? 'vo';

  const freqMap = new Map<
    string,
    { count: number; latestTx: Transaction }
  >();

  for (const tx of transactions) {
    if (tx.tx_type === 'income' || tx.zone === 'income') continue;
    if (tx.category === 'savings' || tx.category === 'debt' || tx.category === 'utilities') continue;
    if (activeMember !== 'all' && tx.member_id !== activeMember) continue;
    if (tx.amount > 1_500_000) continue; // Skip large one-off bills/trips

    const cleanNote = (tx.note || '').trim();
    if (!cleanNote) continue;
    const key = `${tx.member_id}|${tx.category}|${cleanNote.toLowerCase()}`;
    const existing = freqMap.get(key);
    if (!existing) {
      freqMap.set(key, { count: 1, latestTx: tx });
    } else {
      existing.count += 1;
      if (tx.spent_at > existing.latestTx.spent_at) {
        existing.latestTx = tx;
      }
    }
  }

  // Pick habits repeated at least 2 times
  const learned: QuickHabitPreset[] = Array.from(freqMap.values())
    .filter((entry) => entry.count >= 2)
    .sort((a, b) => b.count - a.count)
    .slice(0, 4)
    .map(({ latestTx }, idx) => {
      const z = resolveTransactionZone(latestTx);
      const safeZone: ZoneId = z === 'income' ? 'daily' : z;
      const shortLabel =
        latestTx.note.length > 16 ? `${latestTx.note.slice(0, 15)}…` : latestTx.note;
      return {
        id: `learned-${idx}-${latestTx.id}`,
        emoji: guessHabitEmoji(latestTx.category, latestTx.note),
        label: shortLabel,
        member_id: latestTx.member_id,
        zone: safeZone,
        category: latestTx.category,
        amount: latestTx.amount,
        note: latestTx.note,
      };
    });

  const defaults = getDefaultHabitsFor(targetMember);
  const result = [...learned];

  for (const d of defaults) {
    if (result.length >= 4) break;
    const dup = result.some(
      (r) =>
        r.note.toLowerCase() === d.note.toLowerCase() ||
        r.label.toLowerCase() === d.label.toLowerCase()
    );
    if (!dup) result.push(d);
  }

  return result;
}
