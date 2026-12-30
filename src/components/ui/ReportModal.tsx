import { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Camera,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Eye,
  EyeOff,
  Lock,
  LockOpen,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import {
  ASSET_TYPE_LIST,
  ASSET_TYPE_META,
  CATEGORIES,
  DEBT_TYPE_META,
  GOLD_TYPE_LIST,
  GOLD_TYPE_META,
  INCOME_CATEGORIES,
  SPENDER_OPTIONS,
  ZONES,
  computeAssetValueVND,
  computeCreditCardSettlementSummary,
  classifyBudgetBucket,
  computeWiniePiggyBalance,
  formatShortVND,
  formatVND,
  getAssetTypeMeta,
  getMemberDisplayName,
  getMemberMeta,
  getPeriodKey,
  isMonthClosed,
  isSavingsCategory,
  resolveTransactionZone,
  type AssetType,
  type DebtType,
  type GoldTypeCode,
  type GoldUnit,
  type RolloverTarget,
  type ZoneId,
} from '../../types/finance';
import {
  filterTransactionsByPeriod,
  isIncomeTransaction,
  useFinanceStore,
} from '../../store/useFinanceStore';
import { exportTransactionsToCSV } from '../../lib/csvExport';
import { computeMonthlyAwards } from '../../lib/funInsights';
import { ReportAITab } from './ReportAITab';

const SEARCH_PAGE_SIZE = 40;

interface ReportModalProps {
  open: boolean;
  onClose: () => void;
  onCapturePostcard?: () => void;
  initialTab?: 'overview' | 'balance' | 'search' | 'ai';
}

export function ReportModal({
  open,
  onClose,
  onCapturePostcard,
  initialTab = 'overview',
}: ReportModalProps) {
  const {
    session,
    transactions,
    debtItems,
    assetItems,
    goldPrices,
    goldPricesUpdatedAt,
    goldPricesLoading,
    goldPricesError,
    periodMode,
    selectedYear,
    selectedMonth,
    showIncome,
    memberNames,
    winieGoal,
    monthlyClosings,
    toggleShowIncome,
    openQuickAdd,
    openEditTransaction,
    deleteTransaction,
    addDebtItem,
    deleteDebtItem,
    payDebtItem,
    addAssetItem,
    updateAssetItem,
    deleteAssetItem,
    settleCreditCardStatement,
    unsettleCreditCardStatement,
    closeMonthBooks,
    reopenMonthBooks,
    loadGoldPrices,
  } = useFinanceStore(
    useShallow((s) => ({
      session: s.session,
      transactions: s.transactions,
      debtItems: s.debtItems,
      assetItems: s.assetItems,
      goldPrices: s.goldPrices,
      goldPricesUpdatedAt: s.goldPricesUpdatedAt,
      goldPricesLoading: s.goldPricesLoading,
      goldPricesError: s.goldPricesError,
      periodMode: s.periodMode,
      selectedYear: s.selectedYear,
      selectedMonth: s.selectedMonth,
      showIncome: s.showIncome,
      memberNames: s.memberNames,
      winieGoal: s.winieGoal,
      monthlyClosings: s.monthlyClosings,
      toggleShowIncome: s.toggleShowIncome,
      openQuickAdd: s.openQuickAdd,
      openEditTransaction: s.openEditTransaction,
      deleteTransaction: s.deleteTransaction,
      addDebtItem: s.addDebtItem,
      deleteDebtItem: s.deleteDebtItem,
      payDebtItem: s.payDebtItem,
      addAssetItem: s.addAssetItem,
      updateAssetItem: s.updateAssetItem,
      deleteAssetItem: s.deleteAssetItem,
      settleCreditCardStatement: s.settleCreditCardStatement,
      unsettleCreditCardStatement: s.unsettleCreditCardStatement,
      closeMonthBooks: s.closeMonthBooks,
      reopenMonthBooks: s.reopenMonthBooks,
      loadGoldPrices: s.loadGoldPrices,
    }))
  );

  const [tab, setTab] = useState<'overview' | 'balance' | 'search' | 'ai'>(initialTab);
  const [query, setQuery] = useState('');
  const [searchLimit, setSearchLimit] = useState(SEARCH_PAGE_SIZE);
  const [excludeTet, setExcludeTet] = useState(false);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (open && tab === 'balance' && Object.keys(goldPrices).length === 0 && !goldPricesLoading) {
      void loadGoldPrices(false);
    }
  }, [open, tab, goldPrices, goldPricesLoading, loadGoldPrices]);

  // Add Asset Form State (Đất/BĐS, Vàng, Tiền mặt, Chứng khoán, Crypto, Khác)
  const [addingAsset, setAddingAsset] = useState(false);
  const [assetType, setAssetType] = useState<AssetType>('land');
  const [assetTitle, setAssetTitle] = useState('');
  const [assetAmountStr, setAssetAmountStr] = useState('');
  const [assetGoldType, setAssetGoldType] = useState<GoldTypeCode>('SJ9999');
  const [assetGoldQtyStr, setAssetGoldQtyStr] = useState('');
  const [assetGoldUnit, setAssetGoldUnit] = useState<GoldUnit>('chi');

  // Edit Asset Inline State
  const [editingAssetId, setEditingAssetId] = useState<string | null>(null);
  const [editAssetType, setEditAssetType] = useState<AssetType>('land');
  const [editAssetTitle, setEditAssetTitle] = useState('');
  const [editAssetAmountStr, setEditAssetAmountStr] = useState('');
  const [editAssetGoldType, setEditAssetGoldType] = useState<GoldTypeCode>('SJ9999');
  const [editAssetGoldQtyStr, setEditAssetGoldQtyStr] = useState('');
  const [editAssetGoldUnit, setEditAssetGoldUnit] = useState<GoldUnit>('chi');

  // Add Debt Form State (Nợ tiền mặt, Nợ ngân hàng, Mua trả góp)
  const [addingDebt, setAddingDebt] = useState(false);
  const [debtType, setDebtType] = useState<DebtType>('bank_loan');
  const [debtTitle, setDebtTitle] = useState('');
  const [debtOriginalStr, setDebtOriginalStr] = useState('');
  const [debtPaidStr, setDebtPaidStr] = useState('');
  const [debtMonthlyStr, setDebtMonthlyStr] = useState('');

  // Quick Pay Debt Inline State
  const [payingDebtId, setPayingDebtId] = useState<string | null>(null);
  const [payAmountStr, setPayAmountStr] = useState('');

  // Month-End Closing Wizard State
  const [closingOpen, setClosingOpen] = useState(false);
  const [rolloverTarget, setRolloverTarget] = useState<RolloverTarget>('family_savings');
  const [rolloverAmountStr, setRolloverAmountStr] = useState('');
  const [alsoSettleCc, setAlsoSettleCc] = useState(false);
  const [closingBusy, setClosingBusy] = useState(false);

  useEffect(() => {
    setSearchLimit(SEARCH_PAGE_SIZE);
  }, [query, selectedYear, selectedMonth, periodMode]);

  const periodTx = useMemo(
    () => filterTransactionsByPeriod(transactions, periodMode, selectedYear, selectedMonth),
    [transactions, periodMode, selectedYear, selectedMonth]
  );

  const winiePiggyBalance = useMemo(() => computeWiniePiggyBalance(transactions), [transactions]);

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
      .filter((t) => !isIncomeTransaction(t) && !isSavingsCategory(t.category))
      .reduce((s, t) => s + t.amount, 0);
    return {
      monthNum: prevDate.getMonth() + 1,
      expense: prevExpense,
    };
  }, [transactions, periodMode, selectedYear, selectedMonth]);

  const summary = useMemo(() => {
    let income = 0;
    let expense = 0;
    let cashExpense = 0;
    let savings = 0;
    let creditCard = 0;
    let tetExpense = 0;
    let tetIncome = 0;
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
      const isTet = Boolean(tx.tet_year);
      if (isIncomeTransaction(tx)) {
        income += tx.amount;
        if (isTet) tetIncome += tx.amount;
      } else {
        const isCc = tx.payment_method === 'credit_card';
        if (isCc) {
          creditCard += tx.amount;
        }
        if (tx.category === 'savings') {
          savings += tx.amount;
          future += tx.amount;
        } else if (tx.category === 'savings_withdraw') {
          savings -= tx.amount;
          future -= tx.amount;
        } else {
          expense += tx.amount;
          if (isTet) tetExpense += tx.amount;
          if (!isCc) {
            cashExpense += tx.amount;
          }
          if (!excludeTet || !isTet) {
            byMember[tx.member_id] = (byMember[tx.member_id] || 0) + tx.amount;
            const resolvedZone = resolveTransactionZone(tx);
            if (resolvedZone !== 'income') {
              byZone[resolvedZone] += tx.amount;
            }
            // Classify into 50/30/20 buckets (Vietnamese household tuned)
            const bucket = classifyBudgetBucket(tx);
            if (bucket === 'future') future += tx.amount;
            else if (bucket === 'wants') wants += tx.amount;
            else needs += tx.amount;
          }
        }
      }
    }

    const clampedFuture = Math.max(0, future);
    const totalOutflow = needs + wants + clampedFuture || 1;
    return {
      income,
      expense,
      regularExpense: Math.max(0, expense - tetExpense),
      tetExpense,
      tetIncome,
      cashExpense,
      savings,
      creditCard,
      needsPct: Math.round((needs / totalOutflow) * 100),
      wantsPct: Math.round((wants / totalOutflow) * 100),
      futurePct: Math.round((clampedFuture / totalOutflow) * 100),
      cashRemaining: income - cashExpense - savings,
      remaining: income - expense - savings,
      byZone,
      byMember,
    };
  }, [periodTx, excludeTet]);

  const creditCardSummary = useMemo(
    () => computeCreditCardSettlementSummary(transactions, monthlyClosings),
    [transactions, monthlyClosings]
  );

  // All-time cumulative Balance Sheet (NOT reset by month, excluding Winie's separate piggy bank!)
  const allTimeBalance = useMemo(() => {
    let totalSaved = 0;
    let totalWithdrawn = 0;
    let totalDebtPaidTx = 0;
    for (const tx of transactions) {
      if (isIncomeTransaction(tx)) continue;
      if (tx.category === 'savings') {
        if (tx.member_id !== 'winie') totalSaved += tx.amount;
      } else if (tx.category === 'savings_withdraw') {
        if (tx.member_id !== 'winie') totalWithdrawn += tx.amount;
      } else if (tx.category === 'debt') {
        totalDebtPaidTx += tx.amount;
      }
    }
    const netSavings = Math.max(0, totalSaved - totalWithdrawn);
    const landAssets = assetItems
      .filter((a) => a.type === 'land')
      .reduce((s, a) => s + computeAssetValueVND(a, goldPrices), 0);
    const goldAssets = assetItems
      .filter((a) => a.type === 'gold')
      .reduce((s, a) => s + computeAssetValueVND(a, goldPrices), 0);
    const cashAssets =
      netSavings +
      assetItems
        .filter((a) => a.type === 'cash')
        .reduce((s, a) => s + computeAssetValueVND(a, goldPrices), 0);
    const otherInvestAssets = assetItems
      .filter((a) => a.type === 'stock' || a.type === 'crypto' || a.type === 'other')
      .reduce((s, a) => s + computeAssetValueVND(a, goldPrices), 0);
    const totalAssets = landAssets + goldAssets + cashAssets + otherInvestAssets;

    const totalDebtOriginal = debtItems.reduce((s, d) => s + d.original_amount, 0);
    const totalDebtPaid = debtItems.reduce((s, d) => s + d.paid_amount, 0);
    const totalDebtRemaining = debtItems.reduce(
      (s, d) => s + Math.max(0, d.original_amount - d.paid_amount),
      0
    );
    return {
      totalSaved,
      totalWithdrawn,
      netSavings,
      landAssets,
      goldAssets,
      cashAssets,
      otherInvestAssets,
      totalAssets,
      totalDebtPaidTx,
      totalDebtOriginal,
      totalDebtPaid,
      totalDebtRemaining,
    };
  }, [transactions, debtItems, assetItems, goldPrices]);

  // 6-Month Spending Trend ending at (selectedYear, selectedMonth)
  const sixMonthTrend = useMemo(() => {
    const budget = session?.monthly_budget || 0;
    const months: {
      key: string;
      label: string;
      expense: number;
      isCurrent: boolean;
      isOverBudget: boolean;
    }[] = [];

    for (let offset = 5; offset >= 0; offset--) {
      const d = new Date(selectedYear, selectedMonth - offset, 1);
      const y = d.getFullYear();
      const m = d.getMonth();
      const mTx = filterTransactionsByPeriod(transactions, 'month', y, m);
      const exp = mTx
        .filter((t) => !isIncomeTransaction(t) && !isSavingsCategory(t.category))
        .reduce((s, t) => s + t.amount, 0);
      months.push({
        key: `${y}-${m}`,
        label: `T${m + 1}`,
        expense: exp,
        isCurrent: offset === 0,
        isOverBudget: budget > 0 && exp > budget,
      });
    }

    const maxVal = Math.max(budget, ...months.map((x) => x.expense), 1);
    return { months, maxVal, budget };
  }, [transactions, selectedYear, selectedMonth, session?.monthly_budget]);

  const netWorth =
    allTimeBalance.totalAssets -
    (allTimeBalance.totalDebtRemaining + creditCardSummary.totalUnpaidAllTime);

  const periodKey = getPeriodKey(selectedYear, selectedMonth);
  const periodClosing = periodMode === 'month' ? monthlyClosings[periodKey] : undefined;
  const periodCcStatus = periodMode === 'month' ? creditCardSummary.byMonth[periodKey] : undefined;
  const isPeriodCcSettled = Boolean(periodCcStatus?.isSettled);
  const periodCcUnpaid =
    periodMode === 'month'
      ? (periodCcStatus?.unpaid ?? summary.creditCard)
      : creditCardSummary.totalUnpaidAllTime;

  // Unpaid credit card statements from PRIOR months carried into this month for payment
  const priorUnpaidCcMonths = useMemo(() => {
    if (periodMode !== 'month') return [];
    return Object.entries(creditCardSummary.byMonth)
      .filter(([k, info]) => k < periodKey && info.unpaid > 0)
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([k, info]) => {
        const [yStr, mStr] = k.split('-');
        const year = Number(yStr);
        const month0 = Number(mStr) - 1;
        return {
          key: k,
          year,
          month0,
          label: `T${month0 + 1}/${year}`,
          spent: info.spent,
          unpaid: info.unpaid,
        };
      });
  }, [creditCardSummary, periodKey, periodMode]);

  const priorUnpaidCcTotal = useMemo(
    () => priorUnpaidCcMonths.reduce((s, m) => s + m.unpaid, 0),
    [priorUnpaidCcMonths]
  );

  useEffect(() => {
    setClosingOpen(false);
    // Default false because credit card statements are typically paid in the following month!
    setAlsoSettleCc(false);
    if (summary.remaining > 0) {
      setRolloverTarget('family_savings');
      setRolloverAmountStr(summary.remaining.toLocaleString('vi-VN'));
    } else {
      setRolloverTarget('none');
      setRolloverAmountStr('');
    }
  }, [selectedYear, selectedMonth, periodMode, summary.remaining]);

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
  const displayedExpense = excludeTet ? summary.regularExpense : summary.expense;
  const budgetTarget =
    periodMode === 'year' ? session.monthly_budget * 12 : session.monthly_budget;
  const budgetPct = Math.min(100, Math.round((displayedExpense / (budgetTarget || 1)) * 100));

  const momDiffPct =
    prevMonthStats && prevMonthStats.expense > 0
      ? Math.round(((displayedExpense - prevMonthStats.expense) / prevMonthStats.expense) * 100)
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

        {/* Sub-Tabs: Tổng quan | Tích lũy & Nợ | Tra cứu | Trợ lý AI */}
        <div className="px-5 pt-3 pb-1 shrink-0">
          <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-slate-100">
            <button
              type="button"
              onClick={() => setTab('overview')}
              className={`py-2 rounded-xl text-[11px] font-extrabold transition-all cursor-pointer ${
                tab === 'overview'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              📊 Theo kỳ
            </button>
            <button
              type="button"
              onClick={() => setTab('balance')}
              className={`py-2 rounded-xl text-[11px] font-extrabold transition-all cursor-pointer ${
                tab === 'balance'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              🏦 Tài sản
            </button>
            <button
              type="button"
              onClick={() => setTab('search')}
              className={`py-2 rounded-xl text-[11px] font-extrabold transition-all cursor-pointer ${
                tab === 'search'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              🔍 ({periodTx.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('ai')}
              className={`py-2 rounded-xl text-[11px] font-extrabold transition-all cursor-pointer ${
                tab === 'ai'
                  ? 'bg-gradient-to-r from-indigo-500 to-sky-500 text-white shadow-xs'
                  : 'text-indigo-600 hover:text-indigo-800'
              }`}
            >
              ✨ Trợ lý AI
            </button>
          </div>
        </div>

        {tab === 'overview' ? (
          <div className="p-5 space-y-5 overflow-y-auto flex-1">
            {/* Compact All-time Savings & Remaining Debt Strip */}
            <button
              type="button"
              onClick={() => setTab('balance')}
              className="w-full p-3 rounded-2xl bg-gradient-to-r from-emerald-50 via-teal-50 to-rose-50 border border-teal-200/80 flex items-center justify-between gap-2 text-left hover:shadow-sm transition-all cursor-pointer"
            >
              <div className="min-w-0">
                <div className="text-[10px] font-extrabold uppercase text-teal-700">
                  🏦 Tích lũy toàn thời gian (không reset tháng)
                </div>
                <div className="flex items-center gap-3 mt-0.5 flex-wrap text-xs font-extrabold">
                  <span className={netWorth >= 0 ? 'text-emerald-700' : 'text-rose-700'}>
                    📈 Tài sản ròng: {formatVND(netWorth)}
                  </span>
                  <span className="text-slate-500 font-bold text-[11px]">
                    (💎 {formatShortVND(allTimeBalance.totalAssets)} − 📄{' '}
                    {formatShortVND(
                      allTimeBalance.totalDebtRemaining + creditCardSummary.totalUnpaidAllTime
                    )}
                    )
                  </span>
                </div>
              </div>
              <span className="text-[11px] font-bold text-teal-700 shrink-0">Quản lý →</span>
            </button>
            {/* Privacy-Protected Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                <div className="flex items-center justify-between gap-1">
                  <div className="text-[11px] font-bold text-slate-500">
                    {excludeTet ? 'Chi tiêu sinh hoạt (đã ẩn Tết)' : 'Tổng Chi tiêu'}
                  </div>
                  {summary.tetExpense > 0 && (
                    <button
                      type="button"
                      onClick={() => setExcludeTet((v) => !v)}
                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold cursor-pointer ${
                        excludeTet
                          ? 'bg-rose-600 text-white'
                          : 'bg-rose-100 text-rose-700 hover:bg-rose-200'
                      }`}
                      title="Bật để xem chi tiêu sinh hoạt thường không gồm khoản Tết"
                    >
                      {excludeTet ? '🧧 Hiện Tết' : '🧧 Ẩn Tết'}
                    </button>
                  )}
                </div>
                <div className="text-lg font-extrabold text-slate-900 mt-0.5">
                  {formatVND(displayedExpense)}
                </div>
                {summary.tetExpense > 0 && (
                  <div className="text-[10px] font-bold text-rose-700 mt-0.5">
                    Sinh hoạt: {formatShortVND(summary.regularExpense)} • 🧧 Tết:{' '}
                    {formatShortVND(summary.tetExpense)}
                  </div>
                )}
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
                  Dư thực: {showIncome ? formatVND(summary.remaining) : '••••••••'}
                </div>
                {showIncome && summary.creditCard > 0 && !isPeriodCcSettled && (
                  <div className="text-[10px] font-bold text-sky-700 mt-0.5">
                    💵 Tiền mặt còn trong TK: {formatVND(summary.cashRemaining)}
                  </div>
                )}
                <div className="text-[10px] font-semibold text-emerald-600 mt-1">
                  {summary.savings >= 0
                    ? `Tiết kiệm: ${formatVND(summary.savings)}`
                    : `Rút ròng tiết kiệm: ${formatVND(Math.abs(summary.savings))}`}
                </div>
              </div>
            </div>

            {/* Prior Month(s) Unpaid Credit Card Statement Due This Month! */}
            {periodMode === 'month' && priorUnpaidCcMonths.length > 0 && (
              <div className="px-4 py-3 rounded-2xl bg-amber-50/90 border border-amber-300/90 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-extrabold text-amber-950">
                      🔔 Sao kê thẻ kỳ trước chờ thanh toán trong {periodLabel}
                    </div>
                    <div className="text-[11px] font-medium text-amber-800 mt-0.5">
                      Khi chuyển khoản trả ngân hàng xong, bấm Tất toán ngay bên dưới:
                    </div>
                  </div>
                  <span className="text-xs font-extrabold text-amber-950 shrink-0">
                    {formatVND(priorUnpaidCcTotal)}
                  </span>
                </div>

                <div className="space-y-1.5">
                  {priorUnpaidCcMonths.map((item) => (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-amber-200 text-xs"
                    >
                      <div className="font-bold text-slate-800">
                        💳 Sao kê {item.label}:{' '}
                        <span className="font-extrabold text-purple-800">
                          {formatVND(item.unpaid)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          settleCreditCardStatement(item.year, item.month0, item.spent)
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-[11px] font-extrabold shrink-0 cursor-pointer"
                      >
                        <Check className="w-3 h-3" /> Đã trả {item.label}
                      </button>
                    </div>
                  ))}
                </div>

                <div className="pt-0.5 text-[11px] font-bold text-slate-700 flex items-center justify-between gap-2">
                  <span>💵 Tiền mặt khả dụng {periodLabel} sau khi trả thẻ kỳ trước:</span>
                  <span className="font-extrabold text-slate-900">
                    {showIncome
                      ? formatVND(summary.cashRemaining - priorUnpaidCcTotal)
                      : 'Bấm 👁 Xem'}
                  </span>
                </div>
              </div>
            )}

            {/* Credit Card Statement Summary & 1-Tap Settlement Banner */}
            {summary.creditCard > 0 && (
              <div
                className={`px-4 py-3 rounded-2xl border space-y-2 ${
                  isPeriodCcSettled
                    ? 'bg-emerald-50/75 border-emerald-200'
                    : 'bg-purple-50 border-purple-100'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div
                      className={`text-xs font-extrabold flex items-center gap-1.5 flex-wrap ${
                        isPeriodCcSettled ? 'text-emerald-900' : 'text-purple-800'
                      }`}
                    >
                      <span>💳 Sao kê Thẻ tín dụng {periodLabel}</span>
                      {periodMode === 'month' && isPeriodCcSettled && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold">
                          ✓ Đã tất toán
                        </span>
                      )}
                    </div>
                    <div
                      className={`text-[11px] font-medium mt-0.5 ${
                        isPeriodCcSettled ? 'text-emerald-700' : 'text-purple-600'
                      }`}
                    >
                      {isPeriodCcSettled
                        ? 'Đã thanh toán sao kê — dư nợ thẻ kỳ này không còn trừ vào Tài sản ròng.'
                        : periodCcStatus && periodCcStatus.settled > 0 && periodCcUnpaid > 0
                          ? `Đã tất toán ${formatShortVND(periodCcStatus.settled)}, còn phát sinh mới ${formatVND(periodCcUnpaid)}.`
                          : 'Quẹt thẻ đã tính vào Chi tiêu — sang tháng sau khi trả ngân hàng mới cần bấm Tất toán.'}
                    </div>
                  </div>
                  <div
                    className={`text-sm font-extrabold shrink-0 ${
                      isPeriodCcSettled ? 'text-emerald-800' : 'text-purple-900'
                    }`}
                  >
                    {formatVND(summary.creditCard)}
                  </div>
                </div>

                {periodMode === 'month' && (
                  <div className="flex items-center justify-end gap-2 pt-0.5">
                    {isPeriodCcSettled ? (
                      <button
                        type="button"
                        onClick={() => unsettleCreditCardStatement(selectedYear, selectedMonth)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white hover:bg-slate-100 border border-emerald-200 text-[11px] font-bold text-slate-600 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" /> Hoàn tác tất toán
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          settleCreditCardStatement(selectedYear, selectedMonth, summary.creditCard)
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-[11px] font-extrabold shadow-xs cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        {periodCcStatus && periodCcStatus.settled > 0
                          ? `Tất toán bổ sung (${formatShortVND(periodCcUnpaid)})`
                          : 'Đánh dấu đã tất toán sao kê'}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Month-End Closing & Surplus Rollover Card (Chốt sổ cuối tháng) */}
            {periodMode === 'month' && (
              <div
                className={`p-3.5 rounded-2xl border transition-all ${
                  periodClosing?.closed_at
                    ? 'bg-gradient-to-r from-emerald-50 via-teal-50 to-sky-50 border-emerald-200'
                    : 'bg-gradient-to-r from-indigo-50/80 via-sky-50/70 to-amber-50/60 border-indigo-200/80'
                }`}
              >
                {periodClosing?.closed_at ? (
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2 min-w-0">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-emerald-900">
                            ✅ Đã chốt sổ {periodLabel}
                          </div>
                          <div className="text-[11px] font-semibold text-emerald-700 mt-0.5">
                            Chốt lúc{' '}
                            {new Date(periodClosing.closed_at).toLocaleString('vi-VN', {
                              hour: '2-digit',
                              minute: '2-digit',
                              day: '2-digit',
                              month: '2-digit',
                              year: 'numeric',
                            })}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => reopenMonthBooks(selectedYear, selectedMonth)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white/90 hover:bg-white border border-emerald-200 text-[11px] font-bold text-slate-600 shrink-0 cursor-pointer"
                        title="Mở khóa để chỉnh sửa hoặc chốt lại"
                      >
                        <LockOpen className="w-3 h-3" /> Mở lại
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap text-[11px] font-bold">
                      {periodClosing.rollover_amount && periodClosing.rollover_amount > 0 ? (
                        <span className="px-2.5 py-1 rounded-xl bg-white/90 border border-emerald-200 text-emerald-800">
                          {periodClosing.rollover_target === 'winie_piggy'
                            ? `🐷 Đã chuyển +${formatVND(periodClosing.rollover_amount)} vào Heo đất ${memberNames.winie || 'Winie'}`
                            : `🌱 Đã kết chuyển +${formatVND(periodClosing.rollover_amount)} vào Cây Tài Lộc`}
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-xl bg-white/90 border border-slate-200 text-slate-700">
                          💵 Giữ nguyên số dư tiền mặt (không chuyển quỹ)
                        </span>
                      )}
                      {summary.creditCard > 0 && isPeriodCcSettled && (
                        <span className="px-2.5 py-1 rounded-xl bg-white/90 border border-purple-200 text-purple-800">
                          💳 Đã tất toán sao kê thẻ
                        </span>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                          <ClipboardCheck className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-slate-900">
                            Chốt sổ cuối tháng ({periodLabel})
                          </div>
                          <div className="text-[11px] font-medium text-slate-600 truncate">
                            Kết chuyển tiền dư vào tiết kiệm & tất toán sao kê thẻ 1 chạm
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setClosingOpen((v) => !v)}
                        className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold shrink-0 shadow-xs cursor-pointer"
                      >
                        {closingOpen ? 'Thu gọn' : 'Chốt sổ'}
                      </button>
                    </div>

                    {closingOpen && (
                      <div className="p-3 rounded-2xl bg-white border border-indigo-100 space-y-3">
                        {/* Quick balance summary inside closing panel */}
                        <div className="grid grid-cols-3 gap-1.5 text-center">
                          <div className="p-2 rounded-xl bg-emerald-50/80 border border-emerald-100">
                            <div className="text-[10px] font-bold text-emerald-700">Thu nhập</div>
                            <div className="text-xs font-extrabold text-emerald-900 mt-0.5">
                              {showIncome ? formatShortVND(summary.income) : '••••••'}
                            </div>
                          </div>
                          <div className="p-2 rounded-xl bg-slate-50 border border-slate-200/70">
                            <div className="text-[10px] font-bold text-slate-500">
                              Tiền mặt còn TK
                            </div>
                            <div className="text-xs font-extrabold text-sky-800 mt-0.5">
                              {showIncome ? formatShortVND(summary.cashRemaining) : '••••••'}
                            </div>
                          </div>
                          <div
                            className={`p-2 rounded-xl border ${
                              summary.remaining > 0
                                ? 'bg-amber-50 border-amber-200'
                                : 'bg-slate-50 border-slate-200/70'
                            }`}
                          >
                            <div className="text-[10px] font-bold text-amber-800">
                              Dư thực (trừ thẻ)
                            </div>
                            <div className="text-xs font-extrabold text-amber-950 mt-0.5">
                              {showIncome
                                ? formatShortVND(summary.remaining)
                                : 'Bấm 👁 Xem'}
                            </div>
                          </div>
                        </div>

                        {showIncome && summary.creditCard > 0 && !isPeriodCcSettled && (
                          <div className="px-3 py-2 rounded-xl bg-purple-50/80 border border-purple-200/80 text-[11px] font-semibold text-purple-900 leading-relaxed">
                            💳 Trong <strong>{formatVND(summary.cashRemaining)}</strong> tiền mặt còn lại, nên để dành{' '}
                            <strong>{formatVND(summary.creditCard)}</strong> trong TK chờ tháng sau trả sao kê thẻ; phần dư thực có thể cất tiết kiệm an toàn là{' '}
                            <strong>{formatVND(Math.max(0, summary.remaining))}</strong>.
                          </div>
                        )}

                        {!showIncome && (
                          <button
                            type="button"
                            onClick={toggleShowIncome}
                            className="w-full py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" /> Hiện Thu nhập & Số tiền dư để đối chiếu chốt sổ
                          </button>
                        )}

                        {summary.income === 0 && (
                          <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-900">
                            💡 Tháng này chưa ghi khoản Thu nhập nào. Bạn nên ghi Lương / Thu nhập trước để tính đúng tiền dư cuối tháng.
                          </div>
                        )}

                        {/* Surplus Rollover Destination */}
                        <div className="space-y-2">
                          <div className="text-[11px] font-extrabold text-slate-700">
                            Phân bổ tiền dư cuối tháng vào đâu?
                          </div>
                          <div className="grid grid-cols-3 gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setRolloverTarget('family_savings');
                                if (!rolloverAmountStr && summary.remaining > 0) {
                                  setRolloverAmountStr(summary.remaining.toLocaleString('vi-VN'));
                                }
                              }}
                              className={`p-2 rounded-xl border text-[11px] font-extrabold text-center transition-all cursor-pointer ${
                                rolloverTarget === 'family_savings'
                                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                              }`}
                            >
                              🌱 Cây Tài Lộc
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRolloverTarget('winie_piggy');
                                if (!rolloverAmountStr && summary.remaining > 0) {
                                  setRolloverAmountStr(summary.remaining.toLocaleString('vi-VN'));
                                }
                              }}
                              className={`p-2 rounded-xl border text-[11px] font-extrabold text-center transition-all cursor-pointer ${
                                rolloverTarget === 'winie_piggy'
                                  ? 'bg-pink-600 text-white border-pink-600 shadow-xs'
                                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                              }`}
                            >
                              🐷 Heo {memberNames.winie || 'Winie'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setRolloverTarget('none')}
                              className={`p-2 rounded-xl border text-[11px] font-extrabold text-center transition-all cursor-pointer ${
                                rolloverTarget === 'none'
                                  ? 'bg-slate-800 text-white border-slate-800 shadow-xs'
                                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                              }`}
                            >
                              💵 Giữ tiền mặt
                            </button>
                          </div>

                          {rolloverTarget !== 'none' && (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                inputMode="numeric"
                                value={rolloverAmountStr}
                                onChange={(e) => {
                                  const d = e.target.value.replace(/\D/g, '');
                                  setRolloverAmountStr(
                                    d ? Number(d).toLocaleString('vi-VN') : ''
                                  );
                                }}
                                placeholder="Số tiền kết chuyển vào tiết kiệm (VNĐ)"
                                className="flex-1 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-900"
                              />
                              {showIncome && summary.remaining > 0 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setRolloverAmountStr(summary.remaining.toLocaleString('vi-VN'))
                                  }
                                  className="px-2.5 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-[11px] font-extrabold shrink-0 cursor-pointer"
                                >
                                  100% dư
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Optional 1-tap settle credit card during closing (unchecked by default!) */}
                        {summary.creditCard > 0 && !isPeriodCcSettled && (
                          <label className="flex items-start gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] font-bold text-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={alsoSettleCc}
                              onChange={(e) => setAlsoSettleCc(e.target.checked)}
                              className="w-4 h-4 mt-0.5 accent-purple-600 rounded shrink-0"
                            />
                            <span>
                              💳 Tôi đã thanh toán sớm sao kê thẻ ({formatVND(summary.creditCard)}) ngay trong tháng này{' '}
                              <span className="font-normal text-slate-500">
                                (Bỏ trống nếu để sang tháng sau mới trả ngân hàng)
                              </span>
                            </span>
                          </label>
                        )}

                        <button
                          type="button"
                          disabled={closingBusy}
                          onClick={async () => {
                            setClosingBusy(true);
                            try {
                              const cleanRollover =
                                rolloverTarget !== 'none'
                                  ? Number(rolloverAmountStr.replace(/\D/g, '')) || 0
                                  : 0;
                              await closeMonthBooks({
                                year: selectedYear,
                                month0: selectedMonth,
                                rolloverTarget: cleanRollover > 0 ? rolloverTarget : 'none',
                                rolloverAmount: cleanRollover,
                                settleCreditCard:
                                  summary.creditCard > 0 && !isPeriodCcSettled && alsoSettleCc,
                                creditCardAmount: summary.creditCard,
                              });
                              setClosingOpen(false);
                            } finally {
                              setClosingBusy(false);
                            }
                          }}
                          className="w-full py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-emerald-600 hover:from-indigo-700 hover:to-emerald-700 disabled:opacity-55 text-white text-xs font-extrabold shadow-sm flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Check className="w-4 h-4" />
                          {closingBusy
                            ? 'Đang chốt sổ...'
                            : `Xác nhận chốt sổ ${periodLabel}`}
                        </button>
                      </div>
                    )}
                  </div>
                )}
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
                          {isMonthClosed(monthlyClosings, tx.spent_at) ? (
                            <span
                              title="Tháng đã chốt sổ — bấm 'Mở lại' để chỉnh sửa"
                              className="p-1 text-slate-300 inline-flex items-center"
                            >
                              <Lock className="w-3.5 h-3.5" />
                            </span>
                          ) : (
                            <>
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
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* 6-Month Spending Trend Bar Chart */}
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-slate-800">
                  📈 Xu hướng chi tiêu 6 tháng gần nhất
                </span>
                {sixMonthTrend.budget > 0 && (
                  <span className="text-[10px] font-bold text-slate-400">
                    Ngân sách: {formatShortVND(sixMonthTrend.budget)}/tháng
                  </span>
                )}
              </div>

              <div className="relative pt-4">
                {sixMonthTrend.budget > 0 && (
                  <div
                    className="pointer-events-none absolute inset-x-0 border-t border-dashed border-amber-400/80 z-10"
                    style={{
                      bottom: `${Math.min(
                        100,
                        Math.round((sixMonthTrend.budget / sixMonthTrend.maxVal) * 88)
                      ) + 20}px`,
                    }}
                  />
                )}
                <div className="grid grid-cols-6 gap-2 items-end h-[112px]">
                  {sixMonthTrend.months.map((item) => {
                    const barHeight =
                      item.expense > 0
                        ? Math.max(8, Math.round((item.expense / sixMonthTrend.maxVal) * 88))
                        : 4;
                    return (
                      <div key={item.key} className="flex flex-col items-center justify-end h-full">
                        <span
                          className={`text-[9px] font-extrabold mb-1 ${
                            item.isOverBudget
                              ? 'text-rose-600'
                              : item.isCurrent
                                ? 'text-indigo-700'
                                : 'text-slate-500'
                          }`}
                        >
                          {item.expense > 0 ? formatShortVND(item.expense) : '0'}
                        </span>
                        <div
                          className={`w-full max-w-[34px] rounded-t-lg transition-all ${
                            item.expense === 0
                              ? 'bg-slate-200'
                              : item.isOverBudget
                                ? 'bg-rose-500'
                                : item.isCurrent
                                  ? 'bg-indigo-600 shadow-sm'
                                  : 'bg-sky-400/85'
                          }`}
                          style={{ height: `${barHeight}px` }}
                          title={`${item.label}: ${formatVND(item.expense)}`}
                        />
                        <span
                          className={`text-[10px] font-extrabold mt-1 ${
                            item.isCurrent ? 'text-indigo-700' : 'text-slate-500'
                          }`}
                        >
                          {item.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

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
        ) : tab === 'balance' ? (
          /* TAB 2: ALL-TIME ASSETS (LAND, GOLD, CASH) & DEBTS (CASH, BANK, INSTALLMENT, CREDIT CARD) */
          <div className="p-5 space-y-5 overflow-y-auto flex-1">
            {/* 0. Family Net Worth Hero Card */}
            <div className="p-4 rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-950 to-emerald-950 text-white shadow-md space-y-2">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-300">
                📈 Tài sản ròng gia đình (Net Worth)
              </div>
              <div
                className={`text-2xl font-extrabold ${
                  netWorth >= 0 ? 'text-white' : 'text-rose-300'
                }`}
              >
                {netWorth > 0 ? '+' : ''}
                {formatVND(netWorth)}
              </div>
              <div className="flex items-center gap-2 flex-wrap text-[11px] font-bold text-slate-300">
                <span className="px-2 py-0.5 rounded-lg bg-white/10 text-emerald-200">
                  💎 Tài sản: {formatShortVND(allTimeBalance.totalAssets)}
                </span>
                <span>−</span>
                <span className="px-2 py-0.5 rounded-lg bg-white/10 text-rose-200">
                  🏦 Nợ dài hạn: {formatShortVND(allTimeBalance.totalDebtRemaining)}
                </span>
                <span>−</span>
                <span className="px-2 py-0.5 rounded-lg bg-white/10 text-purple-200">
                  💳 Dư nợ thẻ: {formatShortVND(creditCardSummary.totalUnpaidAllTime)}
                </span>
              </div>
            </div>

            {/* 0.5. Winie's Separate Personal Piggy Bank */}
            <div className="p-3.5 rounded-2xl bg-gradient-to-r from-pink-50 via-rose-50 to-amber-50 border border-pink-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-pink-700">
                  🐷 Heo Đất riêng của {memberNames.winie || 'Winie'} (Không tính chung Ba Mẹ)
                </div>
                <div className="text-xl font-black text-pink-950 mt-0.5">
                  {formatVND(winiePiggyBalance)}
                </div>
                <div className="text-[11px] font-semibold text-pink-700 truncate">
                  🎯 {winieGoal.title} ({Math.min(100, Math.round((winiePiggyBalance / Math.max(1, winieGoal.target)) * 100))}% / {formatShortVND(winieGoal.target)})
                </div>
              </div>
              <div className="text-3xl shrink-0">🧸</div>
            </div>

            {/* 1. Total Assets Card (Đất + Vàng + Tiền mặt) */}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-50 via-amber-50/50 to-sky-50 border border-emerald-200 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-extrabold uppercase text-emerald-700">
                    💎 Tổng Tài Sản Tích Lũy (Toàn thời gian)
                  </div>
                  <div className="text-2xl font-extrabold text-emerald-950 mt-0.5">
                    {formatVND(allTimeBalance.totalAssets)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAddingAsset((v) => !v)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Thêm tài sản
                </button>
              </div>

              {/* Asset Buckets: Đất / BĐS | Vàng | Tiền mặt | Đầu tư & Khác */}
              <div
                className={`grid gap-1.5 text-xs ${
                  allTimeBalance.otherInvestAssets > 0 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'
                }`}
              >
                <div className="p-2 rounded-xl bg-white/85 border border-green-100">
                  <div className="text-[10px] font-bold text-green-700">🏞️ Đất / BĐS</div>
                  <div className="font-extrabold text-slate-900 mt-0.5 truncate">
                    {formatVND(allTimeBalance.landAssets)}
                  </div>
                </div>
                <div className="p-2 rounded-xl bg-white/85 border border-amber-100">
                  <div className="text-[10px] font-bold text-amber-700">🪙 Vàng</div>
                  <div className="font-extrabold text-slate-900 mt-0.5 truncate">
                    {formatVND(allTimeBalance.goldAssets)}
                  </div>
                </div>
                <div className="p-2 rounded-xl bg-white/85 border border-sky-100">
                  <div className="text-[10px] font-bold text-sky-700">💵 Tiền mặt/TK</div>
                  <div className="font-extrabold text-slate-900 mt-0.5 truncate">
                    {formatVND(allTimeBalance.cashAssets)}
                  </div>
                </div>
                {allTimeBalance.otherInvestAssets > 0 && (
                  <div className="p-2 rounded-xl bg-white/85 border border-indigo-100">
                    <div className="text-[10px] font-bold text-indigo-700">📈 Đầu tư / Khác</div>
                    <div className="font-extrabold text-slate-900 mt-0.5 truncate">
                      {formatVND(allTimeBalance.otherInvestAssets)}
                    </div>
                  </div>
                )}
              </div>

              {/* Daily Gold Price Ticker (auto-synced daily at 09:00 VN + manual refresh) */}
              <div className="px-3 py-2 rounded-xl bg-amber-50/90 border border-amber-200/80 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[10px] font-extrabold text-amber-900 flex items-center gap-1.5">
                    <span>🪙 Giá vàng hôm nay (tự động cập nhật 9h mỗi ngày)</span>
                  </div>
                  <button
                    type="button"
                    disabled={goldPricesLoading}
                    onClick={() => void loadGoldPrices(true)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 text-[10px] font-extrabold disabled:opacity-50 cursor-pointer shrink-0"
                  >
                    <RefreshCw className={`w-3 h-3 ${goldPricesLoading ? 'animate-spin' : ''}`} />
                    {goldPricesLoading ? 'Đang lấy...' : 'Cập nhật'}
                  </button>
                </div>
                {Object.keys(goldPrices).length > 0 ? (
                  <>
                    <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                      {(['SJ9999', 'SJL1L10'] as GoldTypeCode[])
                        .filter((code) => goldPrices[code])
                        .map((code) => {
                          const q = goldPrices[code];
                          const buyPerChi = Math.round(q.buy_price / 10);
                          const sellPerChi = Math.round(q.sell_price / 10);
                          return (
                            <div
                              key={code}
                              className="px-2 py-1 rounded-lg bg-white/80 border border-amber-100"
                            >
                              <div className="font-extrabold text-amber-900 truncate">
                                {GOLD_TYPE_META[code].shortLabel}
                              </div>
                              <div className="text-slate-700 font-bold">
                                Mua: <span className="text-emerald-700">{formatShortVND(buyPerChi)}</span>
                                /chỉ · Bán: <span className="text-slate-900">{formatShortVND(sellPerChi)}</span>
                              </div>
                            </div>
                          );
                        })}
                    </div>
                    {goldPricesUpdatedAt && (
                      <div className="text-[10px] text-amber-700/80 font-medium">
                        Cập nhật lúc:{' '}
                        {new Date(goldPricesUpdatedAt).toLocaleString('vi-VN', {
                          hour: '2-digit',
                          minute: '2-digit',
                          day: '2-digit',
                          month: '2-digit',
                        })}{' '}
                        · Tài sản vàng tự quy đổi theo giá mua vào
                      </div>
                    )}
                  </>
                ) : (
                  <div className="text-[10px] text-amber-800/80 font-medium">
                    {goldPricesError || 'Nhấn "Cập nhật" để tải giá vàng mới nhất hôm nay.'}
                  </div>
                )}
              </div>

              {/* Add Asset Form */}
              {addingAsset && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (assetType === 'gold') {
                      const qty = Number(assetGoldQtyStr.replace(',', '.'));
                      const quote = goldPrices[assetGoldType];
                      const manualAmt = Number(assetAmountStr.replace(/\D/g, ''));
                      const chiCount = assetGoldUnit === 'luong' ? qty * 10 : qty;
                      const computedAmt =
                        quote && quote.buy_price > 0 && Number.isFinite(qty) && qty > 0
                          ? Math.round(chiCount * (quote.buy_price / 10))
                          : manualAmt;
                      if ((!Number.isFinite(qty) || qty <= 0) && manualAmt <= 0) return;
                      const autoTitle =
                        assetTitle.trim() ||
                        (Number.isFinite(qty) && qty > 0
                          ? `${qty} ${assetGoldUnit === 'luong' ? 'lượng' : 'chỉ'} ${GOLD_TYPE_META[assetGoldType].shortLabel}`
                          : GOLD_TYPE_META[assetGoldType].label);
                      addAssetItem({
                        type: 'gold',
                        title: autoTitle,
                        amount: computedAmt,
                        ...(Number.isFinite(qty) && qty > 0
                          ? {
                              gold_type: assetGoldType,
                              gold_quantity: qty,
                              gold_unit: assetGoldUnit,
                            }
                          : {}),
                      });
                      setAssetTitle('');
                      setAssetAmountStr('');
                      setAssetGoldQtyStr('');
                      setAddingAsset(false);
                      return;
                    }
                    const amt = Number(assetAmountStr.replace(/\D/g, ''));
                    if (!assetTitle.trim() || amt <= 0) return;
                    addAssetItem({
                      type: assetType,
                      title: assetTitle.trim(),
                      amount: amt,
                    });
                    setAssetTitle('');
                    setAssetAmountStr('');
                    setAddingAsset(false);
                  }}
                  className="p-3 rounded-xl bg-white border border-emerald-200 space-y-2.5"
                >
                  <div>
                    <div className="text-[10px] font-extrabold uppercase text-slate-500 mb-1.5">
                      Chọn loại tài sản
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {ASSET_TYPE_LIST.map((t) => {
                        const meta = ASSET_TYPE_META[t];
                        return (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setAssetType(t)}
                            className={`py-1.5 px-2 rounded-xl text-[11px] font-extrabold transition-all cursor-pointer truncate ${
                              assetType === t
                                ? 'text-white shadow-xs'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                            style={assetType === t ? { backgroundColor: meta.color } : undefined}
                          >
                            {meta.emoji} {meta.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {assetType === 'gold' ? (
                    <div className="space-y-2">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <select
                          value={assetGoldType}
                          onChange={(e) => setAssetGoldType(e.target.value as GoldTypeCode)}
                          className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-slate-800"
                        >
                          {GOLD_TYPE_LIST.map((code) => {
                            const q = goldPrices[code];
                            const priceHint =
                              q && q.buy_price > 0
                                ? ` (${formatShortVND(Math.round(q.buy_price / 10))}/chỉ)`
                                : '';
                            return (
                              <option key={code} value={code}>
                                {GOLD_TYPE_META[code].label}
                                {priceHint}
                              </option>
                            );
                          })}
                        </select>
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            inputMode="decimal"
                            value={assetGoldQtyStr}
                            onChange={(e) =>
                              setAssetGoldQtyStr(e.target.value.replace(/[^0-9.,]/g, ''))
                            }
                            placeholder="Số lượng (VD: 2.5)"
                            required
                            className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold"
                          />
                          <div className="flex rounded-xl bg-slate-100 p-0.5 shrink-0">
                            {(['chi', 'luong'] as GoldUnit[]).map((u) => (
                              <button
                                key={u}
                                type="button"
                                onClick={() => setAssetGoldUnit(u)}
                                className={`px-2 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer ${
                                  assetGoldUnit === u
                                    ? 'bg-amber-500 text-white shadow-xs'
                                    : 'text-slate-600'
                                }`}
                              >
                                {u === 'chi' ? 'Chỉ' : 'Lượng'}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      <input
                        type="text"
                        value={assetTitle}
                        onChange={(e) => setAssetTitle(e.target.value)}
                        placeholder="Tên ghi nhớ (bỏ trống sẽ tự điền theo loại vàng)"
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold"
                      />

                      {(() => {
                        const qty = Number(assetGoldQtyStr.replace(',', '.'));
                        const quote = goldPrices[assetGoldType];
                        if (quote && quote.buy_price > 0 && Number.isFinite(qty) && qty > 0) {
                          const chi = assetGoldUnit === 'luong' ? qty * 10 : qty;
                          const est = Math.round(chi * (quote.buy_price / 10));
                          return (
                            <div className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-900 flex items-center justify-between gap-2">
                              <span>
                                Giá mua: {formatVND(Math.round(quote.buy_price / 10))}/chỉ
                              </span>
                              <span className="font-extrabold text-emerald-700">
                                ≈ {formatVND(est)}
                              </span>
                            </div>
                          );
                        }
                        if (!quote) {
                          return (
                            <input
                              type="text"
                              inputMode="numeric"
                              value={assetAmountStr}
                              onChange={(e) => {
                                const d = e.target.value.replace(/\D/g, '');
                                setAssetAmountStr(d ? Number(d).toLocaleString('vi-VN') : '');
                              }}
                              placeholder="Giá trị tạm tính (VNĐ) — tự cập nhật khi có giá vàng"
                              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold"
                            />
                          );
                        }
                        return null;
                      })()}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={assetTitle}
                        onChange={(e) => setAssetTitle(e.target.value)}
                        placeholder={ASSET_TYPE_META[assetType].placeholder}
                        required
                        className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold"
                      />
                      <input
                        type="text"
                        inputMode="numeric"
                        value={assetAmountStr}
                        onChange={(e) => {
                          const d = e.target.value.replace(/\D/g, '');
                          setAssetAmountStr(d ? Number(d).toLocaleString('vi-VN') : '');
                        }}
                        placeholder="Giá trị hiện tại (VNĐ)"
                        required
                        className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold"
                      />
                    </div>
                  )}

                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="flex-1 py-2 rounded-xl bg-emerald-600 text-white text-xs font-extrabold cursor-pointer"
                    >
                      Lưu tài sản
                    </button>
                    <button
                      type="button"
                      onClick={() => setAddingAsset(false)}
                      className="px-3 py-2 rounded-xl bg-slate-100 text-slate-600 text-xs font-bold cursor-pointer"
                    >
                      Hủy
                    </button>
                  </div>
                </form>
              )}

              {/* Asset Items List */}
              {assetItems.length > 0 && (
                <div className="space-y-1.5">
                  {assetItems.map((asset) => {
                    const meta = getAssetTypeMeta(asset.type);
                    const isEditing = editingAssetId === asset.id;
                    const liveValue = computeAssetValueVND(asset, goldPrices);
                    const isLiveGold =
                      asset.type === 'gold' &&
                      Boolean(asset.gold_type) &&
                      typeof asset.gold_quantity === 'number' &&
                      asset.gold_quantity > 0 &&
                      Boolean(asset.gold_type && goldPrices[asset.gold_type]);

                    return (
                      <div
                        key={asset.id}
                        className="px-3 py-2 rounded-xl bg-white/90 border border-slate-100"
                      >
                        {isEditing ? (
                          <div className="space-y-2">
                            <div className="grid grid-cols-3 gap-1">
                              {ASSET_TYPE_LIST.map((t) => {
                                const tMeta = ASSET_TYPE_META[t];
                                return (
                                  <button
                                    key={t}
                                    type="button"
                                    onClick={() => setEditAssetType(t)}
                                    className={`py-1 px-1.5 rounded-lg text-[10px] font-extrabold cursor-pointer truncate ${
                                      editAssetType === t
                                        ? 'text-white'
                                        : 'bg-slate-100 text-slate-600'
                                    }`}
                                    style={
                                      editAssetType === t
                                        ? { backgroundColor: tMeta.color }
                                        : undefined
                                    }
                                  >
                                    {tMeta.emoji} {tMeta.label}
                                  </button>
                                );
                              })}
                            </div>
                            <input
                              type="text"
                              value={editAssetTitle}
                              onChange={(e) => setEditAssetTitle(e.target.value)}
                              placeholder="Tên tài sản"
                              className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-bold"
                            />
                            {editAssetType === 'gold' ? (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                <select
                                  value={editAssetGoldType}
                                  onChange={(e) =>
                                    setEditAssetGoldType(e.target.value as GoldTypeCode)
                                  }
                                  className="px-2 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-xs font-bold"
                                >
                                  {GOLD_TYPE_LIST.map((code) => (
                                    <option key={code} value={code}>
                                      {GOLD_TYPE_META[code].label}
                                    </option>
                                  ))}
                                </select>
                                <div className="flex gap-1">
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    value={editAssetGoldQtyStr}
                                    onChange={(e) =>
                                      setEditAssetGoldQtyStr(
                                        e.target.value.replace(/[^0-9.,]/g, '')
                                      )
                                    }
                                    placeholder="Số lượng"
                                    className="flex-1 min-w-0 px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-bold"
                                  />
                                  <select
                                    value={editAssetGoldUnit}
                                    onChange={(e) =>
                                      setEditAssetGoldUnit(e.target.value as GoldUnit)
                                    }
                                    className="px-2 py-1.5 rounded-lg bg-slate-100 border border-slate-200 text-xs font-bold"
                                  >
                                    <option value="chi">Chỉ</option>
                                    <option value="luong">Lượng</option>
                                  </select>
                                </div>
                              </div>
                            ) : (
                              <input
                                type="text"
                                inputMode="numeric"
                                value={editAssetAmountStr}
                                onChange={(e) => {
                                  const d = e.target.value.replace(/\D/g, '');
                                  setEditAssetAmountStr(d ? Number(d).toLocaleString('vi-VN') : '');
                                }}
                                placeholder="Giá trị (VNĐ)"
                                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-bold"
                              />
                            )}
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditingAssetId(null)}
                                className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-bold cursor-pointer"
                              >
                                Hủy
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (editAssetType === 'gold') {
                                    const qty = Number(editAssetGoldQtyStr.replace(',', '.'));
                                    const quote = goldPrices[editAssetGoldType];
                                    const chi = editAssetGoldUnit === 'luong' ? qty * 10 : qty;
                                    const computed =
                                      quote && quote.buy_price > 0 && Number.isFinite(qty) && qty > 0
                                        ? Math.round(chi * (quote.buy_price / 10))
                                        : Number(editAssetAmountStr.replace(/\D/g, '')) || asset.amount;
                                    updateAssetItem(asset.id, {
                                      type: 'gold',
                                      title: editAssetTitle.trim() || asset.title,
                                      amount: computed,
                                      gold_type: editAssetGoldType,
                                      gold_quantity: Number.isFinite(qty) && qty > 0 ? qty : undefined,
                                      gold_unit: editAssetGoldUnit,
                                    });
                                  } else {
                                    const amt = Number(editAssetAmountStr.replace(/\D/g, ''));
                                    updateAssetItem(asset.id, {
                                      type: editAssetType,
                                      title: editAssetTitle.trim() || asset.title,
                                      amount: amt,
                                    });
                                  }
                                  setEditingAssetId(null);
                                }}
                                className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-extrabold cursor-pointer"
                              >
                                Lưu
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${meta.bgClass}`}
                                >
                                  {meta.emoji} {meta.label}
                                </span>
                                <span className="text-xs font-bold text-slate-800 truncate">
                                  {asset.title}
                                </span>
                              </div>
                              {asset.type === 'gold' &&
                                asset.gold_type &&
                                asset.gold_quantity &&
                                asset.gold_quantity > 0 && (
                                  <div className="text-[10px] text-amber-700 font-semibold mt-0.5 pl-0.5">
                                    {asset.gold_quantity}{' '}
                                    {asset.gold_unit === 'luong' ? 'lượng' : 'chỉ'} ·{' '}
                                    {GOLD_TYPE_META[asset.gold_type]?.shortLabel || asset.gold_type}
                                    {isLiveGold ? ' · tự cập nhật theo giá mua' : ''}
                                  </div>
                                )}
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <span className="text-xs font-extrabold text-slate-900">
                                {formatVND(liveValue)}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingAssetId(asset.id);
                                  setEditAssetType(asset.type);
                                  setEditAssetTitle(asset.title);
                                  setEditAssetAmountStr(liveValue.toLocaleString('vi-VN'));
                                  setEditAssetGoldType(asset.gold_type || 'SJ9999');
                                  setEditAssetGoldQtyStr(
                                    asset.gold_quantity ? String(asset.gold_quantity) : ''
                                  );
                                  setEditAssetGoldUnit(asset.gold_unit || 'chi');
                                }}
                                title="Sửa tài sản"
                                className="p-1 text-slate-400 hover:text-sky-600 cursor-pointer"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteAssetItem(asset.id)}
                                title="Xóa tài sản"
                                className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Quick Piggy Bank Deposit / Withdraw */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    openQuickAdd({ tx_type: 'expense', zone: 'home', category: 'savings' });
                  }}
                  className="py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Bỏ tiết kiệm ({formatVND(allTimeBalance.netSavings)})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    openQuickAdd({
                      tx_type: 'expense',
                      zone: 'home',
                      category: 'savings_withdraw',
                    });
                  }}
                  className="py-2 px-3 rounded-xl bg-white hover:bg-teal-50 text-teal-800 border border-teal-200 text-xs font-extrabold cursor-pointer"
                >
                  − Rút tiết kiệm
                </button>
              </div>
            </div>

            {/* 2. Monthly Credit Card Debt Card (Nợ theo tháng & Dư nợ chưa tất toán!) */}
            <div
              className={`p-3.5 rounded-2xl border space-y-2 ${
                summary.creditCard > 0 && isPeriodCcSettled
                  ? 'bg-emerald-50/75 border-emerald-200'
                  : 'bg-purple-50 border-purple-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-extrabold text-purple-900 flex items-center gap-1.5 flex-wrap">
                    <span>💳 Sao kê Thẻ tín dụng ({periodLabel})</span>
                    {periodMode === 'month' && summary.creditCard > 0 && isPeriodCcSettled && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold">
                        ✓ Đã tất toán
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] font-medium text-purple-700 mt-0.5">
                    Tổng dư nợ thẻ chưa tất toán (mọi tháng):{' '}
                    <strong className="text-purple-950">
                      {formatVND(creditCardSummary.totalUnpaidAllTime)}
                    </strong>
                  </div>
                </div>
                <div className="text-base font-extrabold text-purple-900 shrink-0">
                  {formatVND(summary.creditCard)}
                </div>
              </div>

              {periodMode === 'month' && summary.creditCard > 0 && (
                <div className="flex justify-end">
                  {isPeriodCcSettled ? (
                    <button
                      type="button"
                      onClick={() => unsettleCreditCardStatement(selectedYear, selectedMonth)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white hover:bg-slate-100 border border-emerald-200 text-[11px] font-bold text-slate-600 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" /> Hoàn tác tất toán {periodLabel}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        settleCreditCardStatement(selectedYear, selectedMonth, summary.creditCard)
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-[11px] font-extrabold cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" /> Đánh dấu đã tất toán {periodLabel}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* 3. Long-term Debt Ledger (Nợ tiền mặt | Nợ ngân hàng | Mua trả góp) */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-500">
                    📄 Nợ dài hạn còn lại (Toàn thời gian)
                  </h3>
                  <div className="text-lg font-extrabold text-rose-700">
                    {formatVND(allTimeBalance.totalDebtRemaining)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAddingDebt((v) => !v)}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-extrabold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Thêm khoản nợ
                </button>
              </div>

              {addingDebt && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const orig = Number(debtOriginalStr.replace(/\D/g, ''));
                    const paid = Number(debtPaidStr.replace(/\D/g, '')) || 0;
                    const monthly = Number(debtMonthlyStr.replace(/\D/g, '')) || 0;
                    if (!debtTitle.trim() || orig <= 0) return;
                    addDebtItem({
                      type: debtType,
                      title: debtTitle.trim(),
                      original_amount: orig,
                      paid_amount: Math.min(orig, paid),
                      monthly_payment: monthly > 0 ? monthly : undefined,
                    });
                    setDebtTitle('');
                    setDebtOriginalStr('');
                    setDebtPaidStr('');
                    setDebtMonthlyStr('');
                    setAddingDebt(false);
                  }}
                  className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5"
                >
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['cash_debt', 'bank_loan', 'installment'] as DebtType[]).map((dt) => {
                      const meta = DEBT_TYPE_META[dt];
                      return (
                        <button
                          key={dt}
                          type="button"
                          onClick={() => setDebtType(dt)}
                          className={`py-1.5 px-2 rounded-xl text-[11px] font-extrabold transition-all cursor-pointer ${
                            debtType === dt
                              ? 'text-white shadow-xs'
                              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                          }`}
                          style={debtType === dt ? { backgroundColor: meta.color } : undefined}
                        >
                          {meta.emoji} {meta.label}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    type="text"
                    value={debtTitle}
                    onChange={(e) => setDebtTitle(e.target.value)}
                    placeholder="Tên khoản nợ (VD: Vay ngân hàng mua đất, Mượn anh Hai, Trả góp TV)"
                    required
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={debtOriginalStr}
                      onChange={(e) => {
                        const d = e.target.value.replace(/\D/g, '');
                        setDebtOriginalStr(d ? Number(d).toLocaleString('vi-VN') : '');
                      }}
                      placeholder="Tổng nợ gốc (VNĐ)"
                      required
                      className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold"
                    />
                    <input
                      type="text"
                      inputMode="numeric"
                      value={debtPaidStr}
                      onChange={(e) => {
                        const d = e.target.value.replace(/\D/g, '');
                        setDebtPaidStr(d ? Number(d).toLocaleString('vi-VN') : '');
                      }}
                      placeholder="Đã trả trước đó (tùy chọn)"
                      className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold"
                    />
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={debtMonthlyStr}
                    onChange={(e) => {
                      const d = e.target.value.replace(/\D/g, '');
                      setDebtMonthlyStr(d ? Number(d).toLocaleString('vi-VN') : '');
                    }}
                    placeholder="Số tiền trả mỗi tháng (tùy chọn, VD: 4.500.000)"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold"
                  />
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="flex-1 py-2 rounded-xl bg-slate-900 text-white text-xs font-extrabold cursor-pointer"
                    >
                      Lưu khoản nợ
                    </button>
                    <button
                      type="button"
                      onClick={() => setAddingDebt(false)}
                      className="px-3 py-2 rounded-xl bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                    >
                      Hủy
                    </button>
                  </div>
                </form>
              )}

              {debtItems.length === 0 ? (
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 text-center space-y-1">
                  <p className="text-xs font-bold text-slate-600">
                    Chưa khai báo khoản nợ tiền mặt, ngân hàng hay trả góp nào
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Tổng các giao dịch trả nợ đã ghi từ trước tới nay:{' '}
                    <span className="font-bold text-slate-600">
                      {formatVND(allTimeBalance.totalDebtPaidTx)}
                    </span>
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {debtItems.map((debt) => {
                    const remaining = Math.max(0, debt.original_amount - debt.paid_amount);
                    const pct = Math.min(
                      100,
                      Math.round((debt.paid_amount / Math.max(1, debt.original_amount)) * 100)
                    );
                    const isDone = remaining === 0;
                    const isPaying = payingDebtId === debt.id;
                    const dMeta = DEBT_TYPE_META[debt.type ?? 'bank_loan'];

                    return (
                      <div
                        key={debt.id}
                        className={`p-3.5 rounded-2xl border space-y-2 ${
                          isDone
                            ? 'bg-emerald-50/70 border-emerald-200'
                            : 'bg-white border-slate-200'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${dMeta.bgClass}`}>
                                {dMeta.emoji} {dMeta.label}
                              </span>
                              <span className="text-sm font-extrabold text-slate-900 truncate">
                                {isDone ? '🎉 ' : ''}
                                {debt.title}
                              </span>
                            </div>
                            <div className="text-[11px] font-semibold text-slate-500 mt-0.5">
                              Đã trả {formatVND(debt.paid_amount)} / {formatVND(debt.original_amount)}{' '}
                              ({pct}%)
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <span
                              className={`text-xs font-extrabold ${
                                isDone ? 'text-emerald-700' : 'text-rose-700'
                              }`}
                            >
                              {isDone ? 'Đã trả hết!' : `Còn ${formatVND(remaining)}`}
                            </span>
                            <button
                              type="button"
                              onClick={() => deleteDebtItem(debt.id)}
                              title="Xóa khoản nợ"
                              className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              isDone ? 'bg-emerald-500' : ''
                            }`}
                            style={{
                              width: `${pct}%`,
                              backgroundColor: isDone ? undefined : dMeta.color,
                            }}
                          />
                        </div>

                        {!isDone &&
                          (isPaying ? (
                            <div className="flex items-center gap-1.5 pt-1">
                              <input
                                type="text"
                                inputMode="numeric"
                                value={payAmountStr}
                                onChange={(e) => {
                                  const d = e.target.value.replace(/\D/g, '');
                                  setPayAmountStr(d ? Number(d).toLocaleString('vi-VN') : '');
                                }}
                                placeholder="Số tiền trả..."
                                className="flex-1 px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold"
                              />
                              <button
                                type="button"
                                onClick={async () => {
                                  const amt = Number(payAmountStr.replace(/\D/g, ''));
                                  if (amt > 0) {
                                    await payDebtItem(debt.id, amt);
                                  }
                                  setPayingDebtId(null);
                                  setPayAmountStr('');
                                }}
                                className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-extrabold cursor-pointer"
                              >
                                Xác nhận
                              </button>
                              <button
                                type="button"
                                onClick={() => setPayingDebtId(null)}
                                className="px-2 py-1.5 rounded-xl bg-slate-100 text-slate-600 text-xs font-bold cursor-pointer"
                              >
                                Hủy
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setPayingDebtId(debt.id);
                                const suggested = Math.min(
                                  remaining,
                                  debt.monthly_payment ?? remaining
                                );
                                setPayAmountStr(suggested.toLocaleString('vi-VN'));
                              }}
                              className="w-full py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-extrabold cursor-pointer"
                            >
                              💸 Ghi trả nợ kỳ này
                              {debt.monthly_payment
                                ? ` (${formatVND(Math.min(remaining, debt.monthly_payment))})`
                                : ''}
                            </button>
                          ))}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : tab === 'search' ? (
          /* TAB 3: SEARCH & RECENT TRANSACTIONS */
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
                            {tx.tet_year && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-700">
                                🧧 Tết {tx.tet_year}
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
                          {isMonthClosed(monthlyClosings, tx.spent_at) ? (
                            <span
                              title="Tháng đã chốt sổ — bấm 'Mở lại' để chỉnh sửa"
                              className="p-1.5 rounded-lg text-slate-300 inline-flex items-center"
                            >
                              <Lock className="w-3.5 h-3.5" />
                            </span>
                          ) : (
                            <>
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
                            </>
                          )}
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
        ) : (
          <div className="p-5 overflow-y-auto flex-1">
            <ReportAITab
              periodLabel={periodLabel}
              periodTx={periodTx}
              budgetTarget={budgetTarget}
              summary={summary}
              prevMonthStats={prevMonthStats}
            />
          </div>
        )}
      </div>
    </div>
  );
}
