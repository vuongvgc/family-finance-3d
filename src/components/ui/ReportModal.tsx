import { useEffect, useMemo, useState } from 'react';
import { BarChart3, Camera, Download, Eye, EyeOff, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import {
  CATEGORIES,
  INCOME_CATEGORIES,
  SPENDER_OPTIONS,
  ZONES,
  formatVND,
  getMemberDisplayName,
  getMemberMeta,
  resolveTransactionZone,
  type ZoneId,
} from '../../types/finance';
import {
  filterTransactionsByPeriod,
  isIncomeTransaction,
  useFinanceStore,
} from '../../store/useFinanceStore';
import { exportTransactionsToCSV } from '../../lib/csvExport';
import { computeMonthlyAwards } from '../../lib/funInsights';

const SEARCH_PAGE_SIZE = 40;

interface ReportModalProps {
  open: boolean;
  onClose: () => void;
  onCapturePostcard?: () => void;
}

export function ReportModal({ open, onClose, onCapturePostcard }: ReportModalProps) {
  const {
    session,
    transactions,
    periodMode,
    selectedYear,
    selectedMonth,
    showIncome,
    memberNames,
    toggleShowIncome,
    openQuickAdd,
    openEditTransaction,
    deleteTransaction,
  } = useFinanceStore(
    useShallow((s) => ({
      session: s.session,
      transactions: s.transactions,
      periodMode: s.periodMode,
      selectedYear: s.selectedYear,
      selectedMonth: s.selectedMonth,
      showIncome: s.showIncome,
      memberNames: s.memberNames,
      toggleShowIncome: s.toggleShowIncome,
      openQuickAdd: s.openQuickAdd,
      openEditTransaction: s.openEditTransaction,
      deleteTransaction: s.deleteTransaction,
    }))
  );

  const [tab, setTab] = useState<'overview' | 'search'>('overview');
  const [query, setQuery] = useState('');
  const [searchLimit, setSearchLimit] = useState(SEARCH_PAGE_SIZE);

  useEffect(() => {
    setSearchLimit(SEARCH_PAGE_SIZE);
  }, [query, selectedYear, selectedMonth, periodMode]);

  const periodTx = useMemo(
    () => filterTransactionsByPeriod(transactions, periodMode, selectedYear, selectedMonth),
    [transactions, periodMode, selectedYear, selectedMonth]
  );

  // Previous month total expense for Month-over-Month comparison
  const prevMonthStats = useMemo(() => {
    if (periodMode !== 'month') return null;
    const prevDate = new Date(selectedYear, selectedMonth - 1, 1);
    const prevTx = filterTransactionsByPeriod(
      transactions,
      'month',
      prevDate.getFullYear(),
      prevDate.getMonth()
    );
    const prevExpense = prevTx
      .filter((t) => !isIncomeTransaction(t) && t.category !== 'savings')
      .reduce((s, t) => s + t.amount, 0);
    return {
      monthNum: prevDate.getMonth() + 1,
      expense: prevExpense,
    };
  }, [transactions, periodMode, selectedYear, selectedMonth]);

  const summary = useMemo(() => {
    let income = 0;
    let expense = 0;
    let savings = 0;
    let creditCard = 0;
    let needs = 0; // 50% Thiết yếu
    let wants = 0; // 30% Hưởng thụ
    let future = 0; // 20% Tích lũy & Phát triển
    const byZone: Record<ZoneId, number> = {
      home: 0,
      daily: 0,
      car: 0,
      motorbike: 0,
      shopping: 0,
      education: 0,
      travel: 0,
    };
    const byMember: Record<string, number> = {};

    for (const tx of periodTx) {
      if (isIncomeTransaction(tx)) {
        income += tx.amount;
      } else {
        if (tx.payment_method === 'credit_card') {
          creditCard += tx.amount;
        }
        if (tx.category === 'savings') {
          savings += tx.amount;
          future += tx.amount;
        } else {
          expense += tx.amount;
          byMember[tx.member_id] = (byMember[tx.member_id] || 0) + tx.amount;
          const resolvedZone = resolveTransactionZone(tx);
          if (resolvedZone !== 'income') {
            byZone[resolvedZone] += tx.amount;
          }
          // Classify into 50/30/20 buckets
          if (tx.category === 'debt' || tx.category === 'edu_parents') {
            future += tx.amount;
          } else if (
            resolvedZone === 'shopping' ||
            resolvedZone === 'travel' ||
            tx.category === 'daily_entertainment' ||
            tx.category === 'friends_hangout' ||
            tx.category === 'travel_dining'
          ) {
            wants += tx.amount;
          } else {
            needs += tx.amount;
          }
        }
      }
    }

    const totalOutflow = needs + wants + future || 1;
    return {
      income,
      expense,
      savings,
      creditCard,
      needsPct: Math.round((needs / totalOutflow) * 100),
      wantsPct: Math.round((wants / totalOutflow) * 100),
      futurePct: Math.round((future / totalOutflow) * 100),
      remaining: income - expense - savings,
      byZone,
      byMember,
    };
  }, [periodTx]);

  const incomeTxList = useMemo(
    () => periodTx.filter((t) => isIncomeTransaction(t)),
    [periodTx]
  );

  const { awards } = useMemo(
    () => computeMonthlyAwards(periodTx, memberNames),
    [periodTx, memberNames]
  );

  const searchedList = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base = periodTx.filter((t) => (showIncome ? true : !isIncomeTransaction(t)));
    if (!q) return base;

    return base.filter((tx) => {
      const isInc = isIncomeTransaction(tx);
      const member = getMemberDisplayName(tx.member_id, memberNames);
      const catLabel = isInc
        ? INCOME_CATEGORIES.find((c) => c.id === tx.category)?.label ?? ''
        : CATEGORIES.find((c) => c.id === tx.category)?.label ?? '';
      const resolvedZone = resolveTransactionZone(tx);
      const zoneLabel = isInc ? 'thu nhập' : ZONES[resolvedZone as ZoneId]?.label ?? '';
      const payLabel = tx.payment_method === 'credit_card' ? 'thẻ tín dụng' : 'tiền mặt';
      const haystack = `${tx.note} ${member} ${catLabel} ${zoneLabel} ${payLabel}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [periodTx, query, showIncome, memberNames]);

  if (!open || !session) return null;

  const periodLabel =
    periodMode === 'month' ? `Tháng ${selectedMonth + 1}/${selectedYear}` : `Năm ${selectedYear}`;

  const sortedZones = (Object.keys(ZONES) as ZoneId[])
    .map((id) => ({ id, meta: ZONES[id], amount: summary.byZone[id] }))
    .sort((a, b) => b.amount - a.amount);

  const totalZoneSum = sortedZones.reduce((s, z) => s + z.amount, 0) || 1;
  const totalMemberSum = Object.values(summary.byMember).reduce((s, v) => s + v, 0) || 1;
  const budgetTarget =
    periodMode === 'year' ? session.monthly_budget * 12 : session.monthly_budget;
  const budgetPct = Math.min(100, Math.round((summary.expense / (budgetTarget || 1)) * 100));

  const momDiffPct =
    prevMonthStats && prevMonthStats.expense > 0
      ? Math.round(((summary.expense - prevMonthStats.expense) / prevMonthStats.expense) * 100)
      : null;

  const handleExport = () => {
    const fileSlug =
      periodMode === 'month'
        ? `chi-tieu-${session.family_code}-T${selectedMonth + 1}-${selectedYear}.csv`
        : `chi-tieu-${session.family_code}-Nam-${selectedYear}.csv`;
    exportTransactionsToCSV(periodTx, fileSlug, memberNames);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden max-h-[90dvh] flex flex-col">
        {/* Header */}
        <div className="px-5 py-3.5 flex items-center justify-between border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-indigo-100 text-indigo-600 flex items-center justify-center">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">Báo cáo {periodLabel}</h2>
              <p className="text-[11px] font-semibold text-slate-500">{session.family_name}</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {onCapturePostcard && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  setTimeout(() => onCapturePostcard(), 120);
                }}
                className="flex items-center gap-1 px-2.5 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-bold cursor-pointer"
                title="Chụp Bưu Thiếp Đảo 3D gửi Zalo"
              >
                <Camera className="w-3.5 h-3.5" /> Bưu thiếp
              </button>
            )}
            <button
              type="button"
              onClick={handleExport}
              className="flex items-center gap-1 px-2.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold cursor-pointer"
              title="Tải file Excel (.csv)"
            >
              <Download className="w-3.5 h-3.5" /> Excel
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 flex items-center justify-center rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Sub-Tabs: Tổng quan | Tra cứu & Gần đây */}
        <div className="px-5 pt-3 pb-1 shrink-0">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-slate-100">
            <button
              type="button"
              onClick={() => setTab('overview')}
              className={`py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                tab === 'overview'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              📊 Tổng quan
            </button>
            <button
              type="button"
              onClick={() => setTab('search')}
              className={`py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                tab === 'search'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              🔍 Tra cứu & Gần đây ({periodTx.length})
            </button>
          </div>
        </div>

        {tab === 'overview' ? (
          <div className="p-5 space-y-5 overflow-y-auto flex-1">
            {/* Privacy-Protected Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                <div className="text-[11px] font-bold text-slate-500">Tổng Chi tiêu</div>
                <div className="text-lg font-extrabold text-slate-900 mt-0.5">
                  {formatVND(summary.expense)}
                </div>
                {momDiffPct !== null && prevMonthStats && (
                  <div
                    className={`inline-block mt-1 text-[11px] font-bold px-2 py-0.5 rounded-full ${
                      momDiffPct <= 0
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-rose-100 text-rose-700'
                    }`}
                  >
                    {momDiffPct <= 0
                      ? `🟢 Giảm ${Math.abs(momDiffPct)}% so với T${prevMonthStats.monthNum}`
                      : `🔴 Tăng ${momDiffPct}% so với T${prevMonthStats.monthNum}`}
                  </div>
                )}
                <div className="mt-2 h-1.5 rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      budgetPct >= 95
                        ? 'bg-rose-500'
                        : budgetPct >= 75
                          ? 'bg-amber-500'
                          : 'bg-sky-500'
                    }`}
                    style={{ width: `${budgetPct}%` }}
                  />
                </div>
                <div className="text-[10px] font-semibold text-slate-400 mt-1">
                  {budgetPct}% ngân sách ({formatVND(budgetTarget)})
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-100">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-emerald-700">Thu nhập & Còn dư</span>
                  <button
                    type="button"
                    onClick={toggleShowIncome}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white text-emerald-700 text-xs font-bold shadow-xs cursor-pointer"
                  >
                    {showIncome ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    {showIncome ? 'Ẩn' : 'Xem'}
                  </button>
                </div>
                <div className="text-base font-extrabold text-emerald-800 mt-1">
                  Thu: {showIncome ? formatVND(summary.income) : '••••••••'}
                </div>
                <div className="text-xs font-bold text-slate-600 mt-0.5">
                  Dư: {showIncome ? formatVND(summary.remaining) : '••••••••'}
                </div>
                <div className="text-[10px] font-semibold text-emerald-600 mt-1">
                  Tiết kiệm: {formatVND(summary.savings)}
                </div>
              </div>
            </div>

            {/* Credit Card Statement Summary Banner */}
            {summary.creditCard > 0 && (
              <div className="px-4 py-3 rounded-2xl bg-purple-50 border border-purple-100 flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-extrabold text-purple-800">
                    💳 Sao kê Thẻ tín dụng {periodLabel}
                  </div>
                  <div className="text-[11px] font-medium text-purple-600">
                    Gồm các khoản chi có chọn nguồn &ldquo;Thẻ tín dụng&rdquo; (không tính trùng)
                  </div>
                </div>
                <div className="text-sm font-extrabold text-purple-900 shrink-0">
                  {formatVND(summary.creditCard)}
                </div>
              </div>
            )}

            {/* Income list (only revealed when eye icon is toggled ON!) */}
            {showIncome && (
              <div className="p-3.5 rounded-2xl bg-emerald-50/40 border border-emerald-100 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-emerald-800">
                    Chi tiết Thu nhập ({incomeTxList.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      openQuickAdd({ tx_type: 'income' });
                    }}
                    className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Thêm thu nhập
                  </button>
                </div>
                {incomeTxList.length === 0 ? (
                  <p className="text-xs text-slate-400">Chưa ghi thu nhập trong kỳ này.</p>
                ) : (
                  incomeTxList.map((tx) => {
                    const cat = INCOME_CATEGORIES.find((c) => c.id === tx.category);
                    const member = getMemberMeta(tx.member_id);
                    return (
                      <div
                        key={tx.id}
                        className="flex items-center justify-between text-xs bg-white px-3 py-2 rounded-xl border border-emerald-100"
                      >
                        <div className="min-w-0">
                          <span className="font-bold text-slate-800">{tx.note || cat?.label}</span>
                          <span className="text-slate-400 ml-1.5">
                            ({memberNames[tx.member_id] || member?.name})
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="font-extrabold text-emerald-600">
                            +{formatVND(tx.amount)}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              openEditTransaction(tx);
                            }}
                            title="Sửa thu nhập"
                            className="p-1 text-slate-400 hover:text-sky-600 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteTransaction(tx.id)}
                            title="Xóa thu nhập"
                            className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* 50 / 30 / 20 Financial Health Meter */}
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-slate-800">
                  ⚖️ Sức khỏe tài chính (Chuẩn 50 / 30 / 20)
                </span>
              </div>
              <div className="h-3 rounded-full overflow-hidden flex bg-slate-200">
                <div
                  className="bg-sky-500 h-full transition-all"
                  style={{ width: `${summary.needsPct}%` }}
                  title="Thiết yếu"
                />
                <div
                  className="bg-amber-400 h-full transition-all"
                  style={{ width: `${summary.wantsPct}%` }}
                  title="Hưởng thụ"
                />
                <div
                  className="bg-emerald-500 h-full transition-all"
                  style={{ width: `${summary.futurePct}%` }}
                  title="Tích lũy & Phát triển"
                />
              </div>
              <div className="grid grid-cols-3 gap-1 text-[11px] font-bold">
                <div className="text-sky-700">
                  🔵 Thiết yếu: {summary.needsPct}%
                </div>
                <div className="text-amber-700 text-center">
                  🟡 Hưởng thụ: {summary.wantsPct}%
                </div>
                <div className="text-emerald-700 text-right">
                  🟢 Tích lũy: {summary.futurePct}%
                </div>
              </div>
            </div>

            {/* Playful Monthly Family Awards */}
            {awards.length > 0 && (
              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-400 mb-2">
                  🏆 Danh hiệu vui {periodLabel}
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  {awards.map((aw) => (
                    <div
                      key={aw.id}
                      className={`p-2.5 rounded-2xl border ${aw.badgeClass}`}
                    >
                      <div className="text-[11px] font-extrabold">
                        {aw.emoji} {aw.title}
                      </div>
                      <div className="text-xs font-black mt-0.5 truncate">
                        {aw.memberEmoji} {aw.memberName}
                      </div>
                      <div className="text-[10px] font-semibold opacity-75">{aw.detail}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Breakdown by 6 Zones */}
            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-400 mb-2.5">
                Chi nhiều nhất vào đâu?
              </h3>
              <div className="space-y-2.5">
                {sortedZones.map(({ id, meta, amount }) => {
                  const pct = Math.round((amount / totalZoneSum) * 100);
                  return (
                    <div key={id}>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-bold text-slate-700">
                          {meta.emoji} {meta.label}
                        </span>
                        <span className="font-extrabold text-slate-900">
                          {formatVND(amount)}{' '}
                          <span className="text-slate-400 font-semibold">({pct}%)</span>
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${pct}%`, backgroundColor: meta.color }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Breakdown by Member */}
            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-400 mb-2.5">
                Chi tiêu theo thành viên
              </h3>
              <div className="space-y-2">
                {SPENDER_OPTIONS.map((m) => {
                  const amt = summary.byMember[m.id] || 0;
                  const pct = Math.round((amt / totalMemberSum) * 100);
                  return (
                    <div key={m.id} className="flex items-center gap-3">
                      <span className="w-24 text-xs font-bold text-slate-700 truncate">
                        {m.emoji} {getMemberDisplayName(m.id, memberNames)}
                      </span>
                      <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${pct}%`, backgroundColor: m.color }}
                        />
                      </div>
                      <span className="w-24 text-right text-xs font-extrabold text-slate-800">
                        {formatVND(amt)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          /* TAB 2: SEARCH & RECENT TRANSACTIONS */
          <div className="p-5 pt-3 flex flex-col gap-3 overflow-hidden flex-1">
            <div className="relative shrink-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder='Tìm nhanh: "xăng", "Winie", "cà phê", "thẻ"...'
                className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 focus:border-sky-500 focus:bg-white outline-none text-sm font-semibold text-slate-800"
              />
            </div>

            <div
              className="flex-1 overflow-y-auto space-y-2"
              onScroll={(e) => {
                if (searchLimit >= searchedList.length) return;
                const el = e.currentTarget;
                if (el.scrollHeight - el.scrollTop - el.clientHeight < 180) {
                  setSearchLimit((prev) => Math.min(searchedList.length, prev + SEARCH_PAGE_SIZE));
                }
              }}
            >
              {searchedList.length === 0 ? (
                <p className="text-center text-xs font-semibold text-slate-400 py-10">
                  Không tìm thấy giao dịch nào khớp &ldquo;{query}&rdquo;
                </p>
              ) : (
                <>
                  {searchedList.slice(0, searchLimit).map((tx) => {
                    const isInc = isIncomeTransaction(tx);
                    const member = getMemberMeta(tx.member_id);
                    const cat = isInc
                      ? INCOME_CATEGORIES.find((c) => c.id === tx.category)
                      : CATEGORIES.find((c) => c.id === tx.category);
                    const dateStr = new Date(tx.spent_at).toLocaleDateString('vi-VN', {
                      day: '2-digit',
                      month: '2-digit',
                    });

                    return (
                      <div
                        key={tx.id}
                        className="tx-item-cv flex items-center justify-between gap-2 p-3 rounded-2xl bg-slate-50 border border-slate-100"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-bold text-slate-700">
                              {member.emoji} {getMemberDisplayName(tx.member_id, memberNames)}
                            </span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600">
                              {cat?.label ?? tx.category}
                            </span>
                            {tx.payment_method === 'credit_card' && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-purple-100 text-purple-700">
                                💳 Thẻ
                              </span>
                            )}
                            <span className="text-[10px] font-semibold text-slate-400">
                              {dateStr}
                            </span>
                          </div>
                          <p className="text-xs font-bold text-slate-800 truncate mt-0.5">
                            {tx.note || cat?.label}
                          </p>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <span
                            className={`text-xs font-extrabold mr-1 ${
                              isInc || tx.category === 'savings'
                                ? 'text-emerald-600'
                                : 'text-slate-900'
                            }`}
                          >
                            {isInc || tx.category === 'savings' ? '+' : '-'}
                            {formatVND(tx.amount)}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              openEditTransaction(tx);
                            }}
                            title="Sửa"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-sky-600 hover:bg-sky-50 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteTransaction(tx.id)}
                            title="Xóa"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  {searchLimit < searchedList.length && (
                    <button
                      type="button"
                      onClick={() =>
                        setSearchLimit((prev) =>
                          Math.min(searchedList.length, prev + SEARCH_PAGE_SIZE)
                        )
                      }
                      className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
                    >
                      Xem thêm ({searchedList.length - searchLimit} giao dịch nữa)
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
