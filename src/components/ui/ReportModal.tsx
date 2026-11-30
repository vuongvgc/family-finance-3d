import { useMemo } from 'react';
import { BarChart3, Download, Eye, EyeOff, Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  FAMILY_MEMBERS,
  INCOME_CATEGORIES,
  ZONES,
  formatVND,
  type ZoneId,
} from '../../types/finance';
import {
  filterTransactionsByPeriod,
  isIncomeTransaction,
  useFinanceStore,
} from '../../store/useFinanceStore';
import { exportTransactionsToCSV } from '../../lib/csvExport';

interface ReportModalProps {
  open: boolean;
  onClose: () => void;
}

export function ReportModal({ open, onClose }: ReportModalProps) {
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
  } = useFinanceStore();

  const periodTx = useMemo(
    () => filterTransactionsByPeriod(transactions, periodMode, selectedYear, selectedMonth),
    [transactions, periodMode, selectedYear, selectedMonth]
  );

  const summary = useMemo(() => {
    let income = 0;
    let expense = 0;
    let savings = 0;
    let creditCard = 0;
    const byZone: Record<ZoneId, number> = {
      home: 0,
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
        } else {
          expense += tx.amount;
          byMember[tx.member_id] = (byMember[tx.member_id] || 0) + tx.amount;
          if (tx.zone !== 'income') {
            byZone[tx.zone] += tx.amount;
          }
        }
      }
    }

    return {
      income,
      expense,
      savings,
      creditCard,
      remaining: income - expense - savings,
      byZone,
      byMember,
    };
  }, [periodTx]);

  const incomeTxList = useMemo(
    () => periodTx.filter((t) => isIncomeTransaction(t)),
    [periodTx]
  );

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

  const handleExport = () => {
    const fileSlug =
      periodMode === 'month'
        ? `chi-tieu-${session.family_code}-T${selectedMonth + 1}-${selectedYear}.csv`
        : `chi-tieu-${session.family_code}-Nam-${selectedYear}.csv`;
    exportTransactionsToCSV(periodTx, fileSlug, memberNames);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-sm p-2 sm:p-4">
      <div className="w-full max-w-lg bg-white rounded-3xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 flex items-center justify-between border-b border-slate-100">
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
            <button
              type="button"
              onClick={handleExport}
              className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold cursor-pointer"
              title="Xuất file CSV mở bằng Excel"
            >
              <Download className="w-3.5 h-3.5" /> Excel
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto">
          {/* Privacy-Protected Summary Cards (stack cleanly on 390px mobile!) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
              <div className="text-[11px] font-bold text-slate-500">Tổng Chi tiêu</div>
              <div className="text-lg font-extrabold text-slate-900 mt-0.5">
                {formatVND(summary.expense)}
              </div>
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
                  const member = FAMILY_MEMBERS.find((m) => m.id === tx.member_id);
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
              {FAMILY_MEMBERS.map((m) => {
                const amt = summary.byMember[m.id] || 0;
                const pct = Math.round((amt / totalMemberSum) * 100);
                return (
                  <div key={m.id} className="flex items-center gap-3">
                    <span className="w-20 text-xs font-bold text-slate-700 truncate">
                      {m.emoji} {memberNames[m.id] || m.name}
                    </span>
                    <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full"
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
      </div>
    </div>
  );
}
