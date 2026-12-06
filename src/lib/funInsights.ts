import {
  formatShortVND,
  getMemberDisplayName,
  getMemberMeta,
  resolveTransactionZone,
  type MemberId,
  type Transaction,
  type ZoneId,
} from '../types/finance';

export interface MonthlyAward {
  id: string;
  emoji: string;
  title: string;
  memberId: MemberId;
  memberName: string;
  memberEmoji: string;
  detail: string;
  badgeClass: string;
}

/**
 * Computes playful monthly family awards + the crowned Top Saver ("Vua Giữ Tiền").
 */
export function computeMonthlyAwards(
  periodTransactions: Transaction[],
  memberNames: Record<MemberId, string>
): { topSaverId: MemberId | null; awards: MonthlyAward[] } {
  const savingsByMember: Partial<Record<MemberId, number>> = {};
  const shopCountByMember: Partial<Record<MemberId, number>> = {};
  const coffeeCountByMember: Partial<Record<MemberId, number>> = {};
  const activeDaysByMember: Partial<Record<MemberId, Set<string>>> = {};

  for (const tx of periodTransactions) {
    const m = tx.member_id;
    if (!activeDaysByMember[m]) activeDaysByMember[m] = new Set();
    activeDaysByMember[m]!.add(tx.spent_at.slice(0, 10));

    if (tx.tx_type === 'income' || tx.zone === 'income') continue;
    const resolvedZone = resolveTransactionZone(tx);

    if (tx.category === 'savings') {
      savingsByMember[m] = (savingsByMember[m] || 0) + tx.amount;
    }
    if (resolvedZone === 'shopping') {
      shopCountByMember[m] = (shopCountByMember[m] || 0) + 1;
    }
    if (
      tx.category === 'daily_meals' ||
      /cà phê|cafe|trà sữa|bạc xỉu/i.test(tx.note || '')
    ) {
      coffeeCountByMember[m] = (coffeeCountByMember[m] || 0) + 1;
    }
  }

  const getMemberInfo = (id: MemberId) => {
    const meta = getMemberMeta(id);
    return {
      name: getMemberDisplayName(id, memberNames),
      emoji: meta.emoji,
    };
  };

  const pickMax = (
    map: Partial<Record<MemberId, number>>,
    excludeShared = true
  ): [MemberId, number] | null => {
    let best: [MemberId, number] | null = null;
    for (const [k, v] of Object.entries(map) as [MemberId, number][]) {
      if (excludeShared && k === 'family') continue;
      if (v > 0 && (!best || v > best[1])) best = [k, v];
    }
    return best;
  };

  const awards: MonthlyAward[] = [];

  const topSaver = pickMax(savingsByMember);
  if (topSaver) {
    const info = getMemberInfo(topSaver[0]);
    awards.push({
      id: 'top_saver',
      emoji: '👑',
      title: 'Vua Giữ Tiền',
      memberId: topSaver[0],
      memberName: info.name,
      memberEmoji: info.emoji,
      detail: `Bỏ heo ${formatShortVND(topSaver[1])}`,
      badgeClass: 'bg-amber-50 border-amber-200 text-amber-900',
    });
  }

  const topShopper = pickMax(shopCountByMember);
  if (topShopper) {
    const info = getMemberInfo(topShopper[0]);
    awards.push({
      id: 'top_shopper',
      emoji: '🛍️',
      title: 'Chiến Thần Chốt Đơn',
      memberId: topShopper[0],
      memberName: info.name,
      memberEmoji: info.emoji,
      detail: `${topShopper[1]} đơn mua sắm`,
      badgeClass: 'bg-pink-50 border-pink-200 text-pink-900',
    });
  }

  const topCoffee = pickMax(coffeeCountByMember);
  if (topCoffee) {
    const info = getMemberInfo(topCoffee[0]);
    awards.push({
      id: 'top_coffee',
      emoji: '☕',
      title: 'Đại Sứ Cà Phê',
      memberId: topCoffee[0],
      memberName: info.name,
      memberEmoji: info.emoji,
      detail: `${topCoffee[1]} lần ăn sáng / cafe`,
      badgeClass: 'bg-orange-50 border-orange-200 text-orange-900',
    });
  }

  const dayCounts: Partial<Record<MemberId, number>> = {};
  for (const [k, set] of Object.entries(activeDaysByMember) as [MemberId, Set<string>][]) {
    dayCounts[k] = set.size;
  }
  const topStreak = pickMax(dayCounts);
  if (topStreak) {
    const info = getMemberInfo(topStreak[0]);
    awards.push({
      id: 'top_streak',
      emoji: '🔥',
      title: 'Tay Hòm Chăm Chỉ',
      memberId: topStreak[0],
      memberName: info.name,
      memberEmoji: info.emoji,
      detail: `Ghi sổ ${topStreak[1]} ngày`,
      badgeClass: 'bg-sky-50 border-sky-200 text-sky-900',
    });
  }

  return {
    topSaverId: topSaver ? topSaver[0] : null,
    awards,
  };
}

/**
 * Generates witty, warm Vietnamese speech bubbles for 3D Chibi characters
 * based on real monthly budget health, savings, or recent transaction.
 */
export function pickChibiQuote({
  memberId,
  budgetPct,
  totalSavings,
  lastZone,
  seed = 0,
}: {
  memberId: MemberId;
  budgetPct: number;
  totalSavings: number;
  lastZone?: ZoneId | null;
  seed?: number;
}): string {
  if (memberId === 'winie') {
    const kidLines = [
      'Winie quàng khăn đỏ mang bánh thăm Bà Ngoại nè! 🧺🍎',
      'Winie yêu Ba Mẹ nhất quả đất! 🥰',
      'Cẩn thận sói xám rình ví tiền Ba Mẹ nha! 🐺😂',
      'Heo đất béo tròn rồi nè Ba Mẹ ơi! 🐷',
    ];
    return kidLines[seed % kidLines.length];
  }

  if (lastZone === 'travel') {
    return 'Xách ba lô lên và đi xả hơi thôi! ✈️';
  }
  if (lastZone === 'daily') {
    return 'Nạp năng lượng cafe & tận hưởng ngày mới thôi! ☕✨';
  }
  if (lastZone === 'shopping') {
    return 'Chốt đơn nhẹ nhàng, cả nhà đều vui! 🛍️';
  }

  if (budgetPct >= 95) {
    const redLines = [
      'Báo động đỏ! Từ mai ăn mì tôm trứng nha! 🍜😂',
      'Phanh gấp phanh gấp, sắp lố ngân sách rồi! 🚨',
      'Cất thẻ tín dụng vào tủ khóa lại thôi! 💳😅',
    ];
    return redLines[seed % redLines.length];
  }

  if (budgetPct >= 75) {
    const warnLines = [
      'Gần chạm vạch rồi, chi tiêu chậm lại xíu nha! ⚖️',
      'Tối nay nấu cơm nhà vừa ngon vừa tiết kiệm! 🍲',
    ];
    return warnLines[seed % warnLines.length];
  }

  if (totalSavings >= 5_000_000) {
    const richLines = [
      'Quỹ tiết kiệm đỉnh quá, sắp đạt mục tiêu rồi! 🌱✨',
      'Ví đang khỏe re, tối nay làm nồi lẩu không? 🍲',
      'Cả nhà giữ tiền giỏi số 1 luôn! 👑',
    ];
    return richLines[seed % richLines.length];
  }

  const chillLines = [
    'Ghi sổ mỗi ngày, cả nhà cùng giàu! 💪',
    'Chạm vào cún Corgi hoặc heo đất thử xem! 🐶🐷',
    'Hôm nay nhà mình ăn món gì ngon đây? 🍽️',
  ];
  return chillLines[seed % chillLines.length];
}
